import { requireStudent } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";
import { submitAttempt } from "@/lib/server/quizzes";

// POST /api/quizzes/{id}/attempts  { answers: number[] } -> QuizResult (graded server-side)
export const POST = route<RouteContext<"/api/quizzes/[id]/attempts">>(async (req, ctx) => {
  const user = await requireStudent();
  return submitAttempt(user, (await ctx.params).id, (await body(req)).answers);
});
