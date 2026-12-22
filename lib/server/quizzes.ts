import "server-only";
import { randomUUID } from "node:crypto";
import type { PublicQuiz, Quiz, QuizResult, QuizSummary, User } from "@/lib/types";
import { exec, json, one, q, tx, type Db } from "./db";
import { HttpError, int, notFound, optStr, str } from "./http";
import { applyLessonCompletion } from "./learning";

async function quizRow(id: string) {
  const r = await one("SELECT z.id, z.course_id, z.title, z.pass_percent, c.status AS course_status FROM quizzes z JOIN courses c ON c.id = z.course_id WHERE z.id = ?", [id]);
  if (!r) throw notFound();
  return r;
}

/** Students may open a quiz only in a published course they're enrolled in. */
async function assertCanTake(user: User, quiz: Awaited<ReturnType<typeof quizRow>>) {
  if (user.role === "admin") return;
  if (quiz.course_status !== "published") throw notFound();
  if (!(await one("SELECT 1 AS ok FROM enrollments WHERE user_id = ? AND course_id = ?", [user.id, quiz.course_id]))) throw new HttpError(403, "not_enrolled");
}

async function questions(quizId: string) {
  return (await q("SELECT id, text, options, correct_index, explanation FROM questions WHERE quiz_id = ? ORDER BY position", [quizId])).map((r) => ({
    id: String(r.id),
    quizId,
    text: String(r.text),
    options: json<string[]>(r.options),
    correctIndex: Number(r.correct_index),
    explanation: (r.explanation as string | null) ?? undefined,
  }));
}

/** The quiz without its answer key. */
export async function quizForUser(user: User, id: string): Promise<PublicQuiz> {
  const z = await quizRow(id);
  await assertCanTake(user, z);
  return {
    id: String(z.id),
    courseId: String(z.course_id),
    title: String(z.title),
    passPercent: Number(z.pass_percent),
    questions: (await questions(id)).map(({ correctIndex: _c, explanation: _e, ...qn }) => qn),
  };
}

export async function listQuizzes() {
  return (await q("SELECT id, title, course_id FROM quizzes ORDER BY title")).map((r) => ({ id: String(r.id), title: String(r.title), courseId: String(r.course_id) }));
}

/** Grade on the server, record the attempt, and complete the quiz lesson on a pass. */
export async function submitAttempt(user: User, quizId: string, answers: unknown): Promise<QuizResult> {
  const z = await quizRow(quizId);
  await assertCanTake(user, z);
  if (user.role !== "student") throw new HttpError(403, "forbidden");
  const qs = await questions(quizId);
  if (!Array.isArray(answers) || answers.length !== qs.length || answers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= qs[i].options.length))
    throw new HttpError(400, "invalid_answers");

  const score = qs.reduce((s, qn, i) => s + (answers[i] === qn.correctIndex ? 1 : 0), 0);
  const total = qs.length;
  const percent = total ? Math.round((score / total) * 100) : 0;
  const passed = percent >= Number(z.pass_percent);
  const attempt = { id: randomUUID(), quizId, userId: user.id, answers: answers as number[], score, total, percent, passed, submittedAt: new Date().toISOString() };

  await tx(async (c) => {
    await exec(
      "INSERT INTO quiz_attempts (id, quiz_id, user_id, answers, score, total, percent, passed, submitted_at) VALUES (?,?,?,?,?,?,?,?,?)",
      [attempt.id, quizId, user.id, JSON.stringify(attempt.answers), score, total, percent, passed, new Date(attempt.submittedAt)],
      c,
    );
    if (passed) {
      const lesson = await one(
        "SELECT l.id FROM lessons l JOIN modules m ON m.id = l.module_id WHERE l.quiz_id = ? AND m.course_id = ? ORDER BY m.position, l.position LIMIT 1",
        [quizId, z.course_id],
        c,
      );
      if (lesson) await applyLessonCompletion(c, user, String(lesson.id), true);
    }
  });

  return { ...attempt, review: qs.map((qn) => ({ correctIndex: qn.correctIndex, explanation: qn.explanation })) };
}

// ================================================================ admin: quiz builder
const MAX_QUESTIONS = 100;

/** Validate a quiz body: title, passPercent and the full question list (which replaces the old one). */
function quizFields(b: Record<string, unknown>) {
  const title = str(b.title, "title", 200);
  const passPercent = int(b.passPercent, "passPercent", 1, 100);
  if (!Array.isArray(b.questions) || b.questions.length < 1 || b.questions.length > MAX_QUESTIONS) throw new HttpError(400, "invalid_questions");
  const qs = b.questions.map((raw) => {
    if (!raw || typeof raw !== "object") throw new HttpError(400, "invalid_questions");
    const qn = raw as Record<string, unknown>;
    const options = qn.options;
    if (!Array.isArray(options) || options.length < 2 || options.length > 6) throw new HttpError(400, "invalid_options");
    return {
      text: str(qn.text, "questionText", 2000),
      options: options.map((o) => str(o, "options", 500)),
      correctIndex: int(qn.correctIndex, "correctIndex", 0, options.length - 1),
      explanation: optStr(qn.explanation, "explanation", 2000),
    };
  });
  return { title, passPercent, questions: qs };
}

async function writeQuestions(c: Db, quizId: string, qs: ReturnType<typeof quizFields>["questions"]) {
  await exec("DELETE FROM questions WHERE quiz_id = ?", [quizId], c);
  for (const [i, qn] of qs.entries())
    await exec(
      "INSERT INTO questions (id, quiz_id, position, text, options, correct_index, explanation) VALUES (?,?,?,?,?,?,?)",
      [randomUUID(), quizId, i + 1, qn.text, JSON.stringify(qn.options), qn.correctIndex, qn.explanation],
      c,
    );
}

/** Quizzes of a course (or all), with question and lesson counts. */
export async function quizSummaries(courseId?: string): Promise<QuizSummary[]> {
  const rows = await q(
    `SELECT z.id, z.course_id, z.title, z.pass_percent,
       (SELECT COUNT(*) FROM questions qn WHERE qn.quiz_id = z.id) AS question_count,
       (SELECT COUNT(*) FROM lessons l WHERE l.quiz_id = z.id) AS lesson_count
     FROM quizzes z ${courseId ? "WHERE z.course_id = ?" : ""} ORDER BY z.title`,
    courseId ? [courseId] : [],
  );
  return rows.map((r) => ({
    id: String(r.id),
    courseId: String(r.course_id),
    title: String(r.title),
    passPercent: Number(r.pass_percent),
    questionCount: Number(r.question_count),
    lessonCount: Number(r.lesson_count),
  }));
}

/** The full quiz, answer key included (admin only). */
export async function quizWithAnswers(id: string): Promise<Quiz> {
  const z = await quizRow(id);
  return { id: String(z.id), courseId: String(z.course_id), title: String(z.title), passPercent: Number(z.pass_percent), questions: await questions(id) };
}

export async function createQuiz(b: Record<string, unknown>): Promise<Quiz> {
  const courseId = str(b.courseId, "courseId", 36);
  const f = quizFields(b);
  const id = randomUUID();
  await tx(async (c) => {
    if (!(await one("SELECT id FROM courses WHERE id = ?", [courseId], c))) throw notFound();
    await exec("INSERT INTO quizzes (id, course_id, title, pass_percent) VALUES (?,?,?,?)", [id, courseId, f.title, f.passPercent], c);
    await writeQuestions(c, id, f.questions);
  });
  return quizWithAnswers(id);
}

/**
 * Replace a quiz's title, pass mark and questions. Past attempts keep their recorded score,
 * and students who already passed keep the quiz lesson completed.
 */
export async function updateQuiz(id: string, b: Record<string, unknown>): Promise<Quiz> {
  await quizRow(id);
  const f = quizFields(b);
  await tx(async (c) => {
    await exec("UPDATE quizzes SET title = ?, pass_percent = ? WHERE id = ?", [f.title, f.passPercent, id], c);
    await writeQuestions(c, id, f.questions);
  });
  return quizWithAnswers(id);
}

/** Delete a quiz that no lesson uses (409 quiz_in_use otherwise). Its attempts go with it. */
export async function deleteQuiz(id: string) {
  await quizRow(id);
  if (await one("SELECT id FROM lessons WHERE quiz_id = ? LIMIT 1", [id])) throw new HttpError(409, "quiz_in_use");
  await exec("DELETE FROM quizzes WHERE id = ?", [id]);
}
