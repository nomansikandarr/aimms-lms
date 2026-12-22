import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";
import { deleteQuiz, quizWithAnswers, updateQuiz } from "@/lib/server/quizzes";

type Ctx = RouteContext<"/api/admin/quizzes/[id]">;

// GET /api/admin/quizzes/{id} -> Quiz (with the answer key)
export const GET = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  return quizWithAnswers((await ctx.params).id);
});

// PATCH /api/admin/quizzes/{id}  { title, passPercent, questions } -> Quiz (questions are replaced)
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  return updateQuiz((await ctx.params).id, await body(req));
});

// DELETE /api/admin/quizzes/{id}  (409 quiz_in_use while a lesson uses it)
export const DELETE = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  await deleteQuiz((await ctx.params).id);
});
