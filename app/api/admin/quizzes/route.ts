import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";
import { createQuiz, quizSummaries } from "@/lib/server/quizzes";

// GET /api/admin/quizzes?courseId= -> QuizSummary[]
export const GET = route(async (req) => {
  await requireAdmin();
  return quizSummaries(new URL(req.url).searchParams.get("courseId") ?? undefined);
});

// POST /api/admin/quizzes  { courseId, title, passPercent, questions: [{ text, options, correctIndex, explanation? }] } -> Quiz
export const POST = route(async (req) => {
  await requireAdmin();
  return createQuiz(await body(req));
});
