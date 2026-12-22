import bcrypt from "bcryptjs";
import type { Connection, PoolConnection } from "mysql2/promise";
import * as data from "./seed-data";

/** Every table, children first, so they can be emptied in order. */
const TABLES = [
  "login_failures",
  "certificate_counters",
  "certificates",
  "quiz_attempts",
  "lesson_progress",
  "enrollments",
  "lessons",
  "questions",
  "quizzes",
  "modules",
  "courses",
  "users",
];

const dt = (iso: string) => new Date(iso);

/**
 * Replace ALL data with the demo data set (6 courses, 8 students, 13 enrollments,
 * 2 quizzes, 3 certificates). Every seeded account's password is DEMO_PASSWORD.
 * Destructive: used by `npm run db:seed` and the dev-only "Reset demo data" button.
 */
export async function seedDemoData(conn: Connection | PoolConnection) {
  const hash = await bcrypt.hash(data.DEMO_PASSWORD, 10);
  await conn.query("SET FOREIGN_KEY_CHECKS = 0");
  try {
    for (const t of TABLES) await conn.query(`DELETE FROM ${t}`);
    await conn.beginTransaction();

    for (const u of data.users)
      await conn.query(
        "INSERT INTO users (id, name, email, phone, cnic, city, role, password_hash, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        [u.id, u.name, u.email.toLowerCase(), u.phone, u.cnic ?? null, u.city ?? null, u.role, hash, dt(u.createdAt)],
      );

    for (const c of data.courses) {
      await conn.query(
        "INSERT INTO courses (id, slug, title, description, category, thumbnail_url, status, duration_label, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [c.id, c.slug, c.title, c.description, c.category, c.thumbnailUrl, c.status, c.durationLabel, dt(c.createdAt), dt(c.updatedAt)],
      );
      for (const m of c.modules)
        await conn.query("INSERT INTO modules (id, course_id, title, position) VALUES (?,?,?,?)", [m.id, c.id, m.title, m.position]);
    }

    // quizzes before lessons (lessons.quiz_id references quizzes)
    for (const q of data.quizzes) {
      await conn.query("INSERT INTO quizzes (id, course_id, title, pass_percent) VALUES (?,?,?,?)", [q.id, q.courseId, q.title, q.passPercent]);
      for (const [i, qu] of q.questions.entries())
        await conn.query(
          "INSERT INTO questions (id, quiz_id, position, text, options, correct_index, explanation) VALUES (?,?,?,?,?,?,?)",
          [qu.id, q.id, i + 1, qu.text, JSON.stringify(qu.options), qu.correctIndex, qu.explanation ?? null],
        );
    }

    for (const c of data.courses)
      for (const m of c.modules)
        for (const l of m.lessons)
          await conn.query(
            "INSERT INTO lessons (id, module_id, title, type, description, youtube_id, pdf_url, quiz_id, duration_minutes, position) VALUES (?,?,?,?,?,?,?,?,?,?)",
            [l.id, m.id, l.title, l.type, l.description, l.youtubeId ?? null, l.pdfUrl ?? null, l.quizId ?? null, l.durationMinutes, l.position],
          );

    for (const e of data.enrollments)
      await conn.query(
        "INSERT INTO enrollments (id, user_id, course_id, enrolled_at, completed_at, last_lesson_id) VALUES (?,?,?,?,?,?)",
        [e.id, e.userId, e.courseId, dt(e.enrolledAt), e.completedAt ? dt(e.completedAt) : null, e.lastLessonId ?? null],
      );

    for (const p of data.lessonProgress)
      await conn.query("INSERT INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?,?,?)", [p.userId, p.lessonId, dt(p.completedAt)]);

    const counters = new Map<number, number>();
    for (const c of data.certificates) {
      const u = data.users.find((x) => x.id === c.userId)!;
      const course = data.courses.find((x) => x.id === c.courseId)!;
      await conn.query(
        "INSERT INTO certificates (id, number, user_id, course_id, student_name, student_cnic, course_title, issued_at, status) VALUES (?,?,?,?,?,?,?,?,?)",
        [c.id, c.number, c.userId, c.courseId, u.name, u.cnic ?? null, course.title, dt(c.issuedAt), c.status],
      );
      const [, year, n] = c.number.split("-");
      counters.set(Number(year), Math.max(counters.get(Number(year)) ?? 0, Number(n)));
    }
    for (const [year, last] of counters)
      await conn.query("INSERT INTO certificate_counters (year, last_number) VALUES (?, ?)", [year, last]);

    await conn.commit();
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
  }
}
