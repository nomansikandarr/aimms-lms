import { resetStudentPassword } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

// POST /api/admin/students/{id}/password  { password }  (signs the student out everywhere)
export const POST = route<RouteContext<"/api/admin/students/[id]/password">>(async (req, ctx) => {
  await requireAdmin();
  await resetStudentPassword((await ctx.params).id, (await body(req)).password);
});
