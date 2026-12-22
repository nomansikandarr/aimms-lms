import "server-only";
import { randomUUID } from "node:crypto";
import type { Certificate, CertificateRow, Enrollment, EnrollmentRow, EnrollmentWithCourse, StudentStats, User } from "@/lib/types";
import { exec, iso, isDuplicate, one, q, tx, type Db, type Row } from "./db";
import { HttpError, notFound } from "./http";
import { loadCourses, lessonRow } from "./courses";

// ------------------------------------------------------------- enrollments
/** Enrollment rows with progress counted from lesson_progress (never stored, so it can't drift). */
const ENROLLMENT_SQL = `
  SELECT e.id, e.user_id, e.course_id, e.enrolled_at, e.completed_at, e.last_lesson_id,
    u.name AS student_name, u.email AS student_email, c.title AS course_title, c.status AS course_status,
    (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = e.course_id) AS total_lessons,
    (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id JOIN modules m ON m.id = l.module_id
       WHERE m.course_id = e.course_id AND p.user_id = e.user_id) AS completed_lessons,
    (SELECT MAX(p.completed_at) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id JOIN modules m ON m.id = l.module_id
       WHERE m.course_id = e.course_id AND p.user_id = e.user_id) AS last_activity
  FROM enrollments e
  JOIN users u ON u.id = e.user_id
  JOIN courses c ON c.id = e.course_id`;

export function toEnrollment(r: Row): Enrollment {
  const total = Number(r.total_lessons);
  const done = Number(r.completed_lessons);
  const complete = total > 0 && done >= total;
  return {
    id: String(r.id),
    userId: String(r.user_id),
    courseId: String(r.course_id),
    enrolledAt: iso(r.enrolled_at)!,
    status: complete ? "completed" : "active",
    progress: total ? Math.round((done / total) * 100) : 0,
    completedLessons: done,
    totalLessons: total,
    lastLessonId: (r.last_lesson_id as string | null) ?? undefined,
    completedAt: complete ? (iso(r.completed_at) ?? iso(r.last_activity)) : undefined,
  };
}

export function toEnrollmentRow(r: Row): EnrollmentRow {
  return { ...toEnrollment(r), studentName: String(r.student_name), studentEmail: String(r.student_email), courseTitle: String(r.course_title) };
}

export async function enrollmentRows(where = "", params: unknown[] = [], db?: Db): Promise<Row[]> {
  return q(`${ENROLLMENT_SQL} ${where}`, params, db);
}

/** A student's enrollments in published courses, newest first, each with its full course. */
export async function myEnrollments(userId: string): Promise<(EnrollmentWithCourse & { lastActivity?: string })[]> {
  const rows = await enrollmentRows("WHERE e.user_id = ? AND c.status = 'published' ORDER BY e.enrolled_at DESC", [userId]);
  const courses = new Map((await loadCourses(rows.map((r) => String(r.course_id)))).map((c) => [c.id, c]));
  return rows.map((r) => ({ ...toEnrollment(r), course: courses.get(String(r.course_id))!, lastActivity: iso(r.last_activity) }));
}

/** The course to "continue": the most recently active unfinished one, else the newest enrollment. */
export async function continueLearning(userId: string): Promise<EnrollmentWithCourse | null> {
  const list = await myEnrollments(userId);
  const active = list.filter((e) => e.status === "active");
  if (!active.length) return strip(list[0]) ?? null;
  const last = (e: (typeof list)[number]) => e.lastActivity ?? e.enrolledAt;
  return strip(active.sort((a, b) => (last(b) > last(a) ? 1 : -1))[0]) ?? null;
}
const strip = <T extends { lastActivity?: string }>(e?: T) => {
  if (!e) return e;
  const { lastActivity: _, ...rest } = e;
  return rest;
};

export async function myStats(userId: string): Promise<StudentStats> {
  const r = await one(
    `SELECT
      (SELECT COUNT(*) FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.user_id = ? AND c.status = 'published') AS enrolled,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?) AS lessons_completed,
      (SELECT COUNT(*) FROM certificates WHERE user_id = ? AND status = 'valid') AS certificates`,
    [userId, userId, userId],
  );
  return { enrolled: Number(r?.enrolled ?? 0), lessonsCompleted: Number(r?.lessons_completed ?? 0), certificates: Number(r?.certificates ?? 0) };
}

export async function completedLessonIds(userId: string): Promise<string[]> {
  return (await q("SELECT lesson_id FROM lesson_progress WHERE user_id = ?", [userId])).map((r) => String(r.lesson_id));
}

export async function setLastLesson(userId: string, courseId: string, lessonId: string) {
  const l = await lessonRow(lessonId);
  if (l.courseId !== courseId) throw notFound();
  await exec("UPDATE enrollments SET last_lesson_id = ? WHERE user_id = ? AND course_id = ?", [lessonId, userId, courseId]);
}

// ------------------------------------------------------------- completion
/**
 * Mark a lesson done/undone for a student, update completed_at, and issue the
 * certificate when the last lesson is completed. Runs inside `c` (a transaction).
 */
export async function applyLessonCompletion(c: Db, user: User, lessonId: string, completed: boolean) {
  const lesson = await lessonRow(lessonId, c);
  // Lock this enrollment so concurrent completions can't issue two certificates.
  const enr = await one("SELECT id, completed_at FROM enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE", [user.id, lesson.courseId], c);
  if (!enr) throw new HttpError(403, "not_enrolled");

  if (completed) await exec("INSERT IGNORE INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, ?)", [user.id, lessonId, new Date()], c);
  else await exec("DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?", [user.id, lessonId], c);

  const row = (await enrollmentRows("WHERE e.id = ?", [enr.id], c))[0];
  const enrollment = toEnrollment(row);
  if (enrollment.status === "completed" && !row.completed_at) {
    const now = new Date();
    await exec("UPDATE enrollments SET completed_at = ?, last_lesson_id = ? WHERE id = ?", [now, lessonId, enr.id], c);
    enrollment.completedAt = now.toISOString();
  } else {
    await exec("UPDATE enrollments SET last_lesson_id = ?, completed_at = IF(? , completed_at, NULL) WHERE id = ?", [lessonId, enrollment.status === "completed", enr.id], c);
  }
  enrollment.lastLessonId = lessonId;

  let certificate: Certificate | undefined;
  if (enrollment.status === "completed") certificate = await issueCertificate(c, user, lesson.courseId, String(row.course_title));
  return { enrollment, certificate };
}

export async function setLessonComplete(user: User, lessonId: string, completed: boolean) {
  const lesson = await lessonRow(lessonId);
  const type = await one("SELECT type FROM lessons WHERE id = ?", [lesson.id]);
  // Quiz lessons are completed only by passing the quiz.
  if (completed && type?.type === "quiz") throw new HttpError(400, "quiz_requires_pass");
  return tx((c) => applyLessonCompletion(c, user, lessonId, completed));
}

// ------------------------------------------------------------- certificates
/** Next number for this year, e.g. AIMMS-2026-0007. Atomic; numbers are never reused. */
async function nextCertificateNumber(c: Db): Promise<string> {
  const year = new Date().getUTCFullYear();
  await exec(
    "INSERT INTO certificate_counters (year, last_number) VALUES (?, LAST_INSERT_ID(1)) ON DUPLICATE KEY UPDATE last_number = LAST_INSERT_ID(last_number + 1)",
    [year],
    c,
  );
  const r = await one<{ n: number }>("SELECT LAST_INSERT_ID() AS n", [], c);
  return `AIMMS-${year}-${String(r!.n).padStart(4, "0")}`;
}

/** Issue the certificate for a completed course, unless one already exists. Returns it only if new. */
async function issueCertificate(c: Db, user: User, courseId: string, courseTitle: string): Promise<Certificate | undefined> {
  if (await one("SELECT id FROM certificates WHERE user_id = ? AND course_id = ?", [user.id, courseId], c)) return undefined;
  const cert: Certificate = { id: randomUUID(), number: await nextCertificateNumber(c), userId: user.id, courseId, issuedAt: new Date().toISOString(), status: "valid" };
  try {
    await exec(
      "INSERT INTO certificates (id, number, user_id, course_id, student_name, student_cnic, course_title, issued_at, status) VALUES (?,?,?,?,?,?,?,?, 'valid')",
      [cert.id, cert.number, user.id, courseId, user.name, user.cnic ?? null, courseTitle, new Date(cert.issuedAt)],
      c,
    );
  } catch (e) {
    if (isDuplicate(e)) return undefined;
    throw e;
  }
  return cert;
}

const CERT_SQL = "SELECT id, number, user_id, course_id, student_name, student_cnic, course_title, issued_at, status FROM certificates";

function toCertRow(r: Row): CertificateRow & { cnic?: string } {
  return {
    id: String(r.id),
    number: String(r.number),
    userId: String(r.user_id ?? ""),
    courseId: String(r.course_id ?? ""),
    issuedAt: iso(r.issued_at)!,
    status: r.status as Certificate["status"],
    studentName: String(r.student_name),
    courseTitle: String(r.course_title),
    cnic: (r.student_cnic as string | null) ?? undefined,
  };
}
const withoutCnic = ({ cnic: _, ...c }: CertificateRow & { cnic?: string }): CertificateRow => c;

export async function myCertificates(userId: string): Promise<CertificateRow[]> {
  return (await q(`${CERT_SQL} WHERE user_id = ? ORDER BY issued_at DESC`, [userId])).map(toCertRow).map(withoutCnic);
}

export async function allCertificates(): Promise<CertificateRow[]> {
  return (await q(`${CERT_SQL} ORDER BY issued_at DESC, number DESC`)).map(toCertRow).map(withoutCnic);
}

/** One certificate, for its owner or an admin. Includes the CNIC printed on it. */
export async function certificateFor(user: User, id: string) {
  const r = await one(`${CERT_SQL} WHERE id = ?`, [id]);
  if (!r || (user.role !== "admin" && r.user_id !== user.id)) throw notFound();
  return toCertRow(r);
}

/** Revoke a certificate (verification then fails) or restore it. */
export async function setCertificateStatus(id: string, status: Certificate["status"]): Promise<CertificateRow> {
  if (!(await one("SELECT id FROM certificates WHERE id = ?", [id]))) throw notFound();
  await exec("UPDATE certificates SET status = ? WHERE id = ?", [status, id]);
  return withoutCnic(toCertRow((await one(`${CERT_SQL} WHERE id = ?`, [id]))!));
}

/** Public check by certificate number, optionally confirming the holder's CNIC. */
export async function verifyCertificate(number: string, cnic?: string) {
  const r = await one(`${CERT_SQL} WHERE number = ?`, [number.trim().toUpperCase()]);
  if (!r) return { valid: false, reason: "not_found" as const };
  const cert = toCertRow(r);
  if (cnic) {
    const digits = (s: string) => s.replace(/\D/g, "");
    if (!cert.cnic || digits(cert.cnic) !== digits(cnic)) return { valid: false, reason: "cnic_mismatch" as const };
  }
  if (cert.status === "revoked") return { valid: false, reason: "revoked" as const, certificate: withoutCnic(cert) };
  return { valid: true, certificate: withoutCnic(cert) };
}
