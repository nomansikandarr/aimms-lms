import { unenroll } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

// DELETE /api/admin/enrollments/{id}  (lesson progress is kept; certificates stay)
export const DELETE = route<RouteContext<"/api/admin/enrollments/[id]">>(async (_req, ctx) => {
  await requireAdmin();
  await unenroll((await ctx.params).id);
});
