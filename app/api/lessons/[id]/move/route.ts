import { requireAdmin } from "@/lib/server/auth";
import { moveLesson } from "@/lib/server/courses";
import { body, direction, route } from "@/lib/server/http";

// POST /api/lessons/{id}/move  { direction: -1 | 1 } (admin)
export const POST = route<RouteContext<"/api/lessons/[id]/move">>(async (req, ctx) => {
  await requireAdmin();
  await moveLesson((await ctx.params).id, direction((await body(req)).direction));
});
