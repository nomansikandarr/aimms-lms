import { requireAdmin } from "@/lib/server/auth";
import { moveModule } from "@/lib/server/courses";
import { body, direction, route } from "@/lib/server/http";

// POST /api/modules/{id}/move  { direction: -1 | 1 } (admin)
export const POST = route<RouteContext<"/api/modules/[id]/move">>(async (req, ctx) => {
  await requireAdmin();
  await moveModule((await ctx.params).id, direction((await body(req)).direction));
});
