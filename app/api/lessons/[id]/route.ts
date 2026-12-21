import { requireAdmin } from "@/lib/server/auth";
import { deleteLesson, updateLesson } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/lessons/[id]">;

// PATCH /api/lessons/{id} (admin) -> Lesson
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  return updateLesson((await ctx.params).id, await body(req));
});

// DELETE /api/lessons/{id} (admin)
export const DELETE = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  await deleteLesson((await ctx.params).id);
});
