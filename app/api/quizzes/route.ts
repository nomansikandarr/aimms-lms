import { requireAdmin } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { listQuizzes } from "@/lib/server/quizzes";

// GET /api/quizzes (admin) -> { id, title, courseId }[]
export const GET = route(async () => {
  await requireAdmin();
  return listQuizzes();
});
