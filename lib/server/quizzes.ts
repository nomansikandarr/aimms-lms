import "server-only";
import { randomUUID } from "node:crypto";
import type { PublicQuiz, QuizResult, User } from "@/lib/types";
import { exec, json, one, q, tx } from "./db";
import { HttpError, notFound } from "./http";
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
