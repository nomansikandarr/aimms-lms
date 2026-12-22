import "server-only";
import { randomUUID } from "node:crypto";
import type { AdminStats, Enrollment, EnrollmentRow, StudentRow, User } from "@/lib/types";
import { exec, isDuplicate, one, q } from "./db";
import { HttpError, notFound, optStr, str } from "./http";
import { hashPassword, newPassword, setPassword, toUser } from "./auth";
import { courseSummaries } from "./courses";
import { enrollmentRows, toEnrollment, toEnrollmentRow } from "./learning";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function listStudents(): Promise<StudentRow[]> {
  const [users, rows] = await Promise.all([
    q("SELECT id, name, email, phone, cnic, city, role, created_at FROM users WHERE role = 'student' ORDER BY created_at DESC"),
    enrollmentRows("WHERE u.role = 'student' ORDER BY e.enrolled_at"),
  ]);
  const byUser = new Map<string, EnrollmentRow[]>();
  for (const r of rows.map(toEnrollmentRow)) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  return users.map((r) => {
    const ens = byUser.get(String(r.id)) ?? [];
    return {
      ...toUser(r),
      enrollments: ens.map((e) => ({ courseId: e.courseId, courseTitle: e.courseTitle, progress: e.progress })),
      avgProgress: ens.length ? Math.round(ens.reduce((s, e) => s + e.progress, 0) / ens.length) : 0,
    };
  });
}

/** Profile fields an admin sets for a student (validated). */
export function studentFields(b: Record<string, unknown>) {
  const email = str(b.email, "email", 190).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "invalid_email");
  return {
    name: str(b.name, "name", 120),
    email,
    phone: str(b.phone, "phone", 30),
    cnic: optStr(b.cnic, "cnic", 20),
    city: optStr(b.city, "city", 80),
  };
}

async function studentRow(id: string) {
  const r = await one("SELECT id, name, email, phone, cnic, city, role, created_at FROM users WHERE id = ? AND role = 'student'", [id]);
  if (!r) throw notFound();
  return r;
}

export async function createStudent(b: Record<string, unknown>): Promise<User> {
  const password = newPassword(b.password);
  const u = { id: randomUUID(), ...studentFields(b), created_at: new Date() };
  try {
    await exec(
      "INSERT INTO users (id, name, email, phone, cnic, city, role, password_hash, created_at) VALUES (?,?,?,?,?,?, 'student', ?, ?)",
      [u.id, u.name, u.email, u.phone, u.cnic, u.city, await hashPassword(password), u.created_at],
    );
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "email_taken");
    throw e;
  }
  return toUser({ ...u, role: "student" });
}

/** Edit a student's profile. Certificates already issued keep the name/CNIC printed on them. */
export async function updateStudent(id: string, b: Record<string, unknown>): Promise<User> {
  await studentRow(id);
  const f = studentFields(b);
  try {
    await exec("UPDATE users SET name = ?, email = ?, phone = ?, cnic = ?, city = ? WHERE id = ?", [f.name, f.email, f.phone, f.cnic, f.city, id]);
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "email_taken");
    throw e;
  }
  return toUser(await studentRow(id));
}

/** Delete a student with their enrollments, progress and attempts. Their certificates stay valid. */
export async function deleteStudent(id: string) {
  await studentRow(id);
  await exec("DELETE FROM users WHERE id = ? AND role = 'student'", [id]);
}

/** Set a new password for a student and sign them out everywhere. */
export async function resetStudentPassword(id: string, password: unknown) {
  await studentRow(id);
  await setPassword(id, newPassword(password));
}

export async function enroll(b: Record<string, unknown>): Promise<Enrollment> {
  const userId = str(b.userId, "userId", 36);
  const courseId = str(b.courseId, "courseId", 36);
  if (!(await one("SELECT id FROM users WHERE id = ? AND role = 'student'", [userId]))) throw notFound();
  if (!(await one("SELECT id FROM courses WHERE id = ?", [courseId]))) throw notFound();
  const id = randomUUID();
  try {
    await exec("INSERT INTO enrollments (id, user_id, course_id, enrolled_at) VALUES (?,?,?,?)", [id, userId, courseId, new Date()]);
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "already_enrolled");
    throw e;
  }
  return toEnrollment((await enrollmentRows("WHERE e.id = ?", [id]))[0]);
}

/**
 * Remove an enrollment. The student's lesson progress is kept, so re-enrolling restores it;
 * a certificate already issued for the course stays valid (revoke it separately if needed).
 */
export async function unenroll(id: string) {
  const res = await exec("DELETE FROM enrollments WHERE id = ?", [id]);
  if (!res.affectedRows) throw notFound();
}

export async function listEnrollments(): Promise<EnrollmentRow[]> {
  return (await enrollmentRows("ORDER BY e.enrolled_at DESC")).map(toEnrollmentRow);
}

export async function adminStats(): Promise<AdminStats> {
  const [counts, rows, popular] = await Promise.all([
    one(`SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
      (SELECT COUNT(*) FROM courses) AS courses,
      (SELECT COUNT(*) FROM courses WHERE status = 'published') AS published,
      (SELECT COUNT(*) FROM certificates) AS certificates`),
    enrollmentRows("ORDER BY e.enrolled_at DESC"),
    q("SELECT course_id, COUNT(*) AS n FROM enrollments GROUP BY course_id ORDER BY n DESC LIMIT 5"),
  ]);
  const enrollments = rows.map(toEnrollmentRow);
  const summaries = await courseSummaries(popular.map((p) => String(p.course_id)));
  return {
    totalStudents: Number(counts?.students ?? 0),
    totalCourses: Number(counts?.courses ?? 0),
    publishedCourses: Number(counts?.published ?? 0),
    totalEnrollments: enrollments.length,
    completions: enrollments.filter((e) => e.status === "completed").length,
    certificatesIssued: Number(counts?.certificates ?? 0),
    recentEnrollments: enrollments.slice(0, 6),
    popularCourses: popular
      .map((p) => ({ course: summaries.get(String(p.course_id))!, enrollments: Number(p.n) }))
      .filter((p) => p.course),
  };
}
