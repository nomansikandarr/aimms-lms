import { requireAdmin } from "@/lib/server/auth";
import { addModule } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

// POST /api/courses/{id}/modules  { title } (admin) -> Module
export const POST = route<RouteContext<"/api/courses/[id]/modules">>(async (req, ctx) => {
  await requireAdmin();
  return addModule((await ctx.params).id, (await body(req)).title);
});
