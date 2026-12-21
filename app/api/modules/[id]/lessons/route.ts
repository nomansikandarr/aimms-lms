import { requireAdmin } from "@/lib/server/auth";
import { addLesson } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

// POST /api/modules/{id}/lessons (admin) -> Lesson
export const POST = route<RouteContext<"/api/modules/[id]/lessons">>(async (req, ctx) => {
  await requireAdmin();
  return addLesson((await ctx.params).id, await body(req));
});
