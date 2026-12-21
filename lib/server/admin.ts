import "server-only";
import { randomUUID } from "node:crypto";
import type { AdminStats, Enrollment, EnrollmentRow, StudentRow, User } from "@/lib/types";
import { exec, isDuplicate, one, q } from "./db";
import { HttpError, notFound, optStr, str } from "./http";
import { hashPassword, toUser } from "./auth";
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

export async function createStudent(b: Record<string, unknown>): Promise<User> {
  const email = str(b.email, "email", 190).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, "invalid_email");
  const password = typeof b.password === "string" ? b.password : "";
  if (password.length < 8 || password.length > 72) throw new HttpError(400, "invalid_password");
  const u = {
    id: randomUUID(),
    name: str(b.name, "name", 120),
    email,
    phone: str(b.phone, "phone", 30),
    cnic: optStr(b.cnic, "cnic", 20),
    city: optStr(b.city, "city", 80),
    created_at: new Date(),
  };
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
