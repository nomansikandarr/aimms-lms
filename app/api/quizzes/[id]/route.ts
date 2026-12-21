import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { quizForUser } from "@/lib/server/quizzes";

// GET /api/quizzes/{id} -> PublicQuiz (never includes correct answers)
export const GET = route<RouteContext<"/api/quizzes/[id]">>(async (_req, ctx) => quizForUser(await requireUser(), (await ctx.params).id));
