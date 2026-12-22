import { deleteStudent, updateStudent } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/admin/students/[id]">;

// PATCH /api/admin/students/{id}  { name, email, phone, cnic?, city? } -> User   (409 email_taken)
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  return updateStudent((await ctx.params).id, await body(req));
});

// DELETE /api/admin/students/{id}  (enrollments, progress and attempts go too; certificates stay)
export const DELETE = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  await deleteStudent((await ctx.params).id);
});
