import { requireAdmin, requireUser } from "@/lib/server/auth";
import { courseForUser, deleteCourse, loadCourse, updateCourse } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/courses/[id]">;

// GET /api/courses/{id} -> Course (admins: any; students: enrolled published courses only)
export const GET = route<Ctx>(async (_req, ctx) => {
  const user = await requireUser();
  return courseForUser(user, await loadCourse((await ctx.params).id), { requireEnrolled: true });
});

// PATCH /api/courses/{id} (admin)
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  return updateCourse((await ctx.params).id, await body(req));
});

// DELETE /api/courses/{id} (admin)
export const DELETE = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  await deleteCourse((await ctx.params).id);
});
