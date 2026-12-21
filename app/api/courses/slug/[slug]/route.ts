import { requireUser } from "@/lib/server/auth";
import { courseForUser, courseIdBySlug, loadCourse } from "@/lib/server/courses";
import { notFound, route } from "@/lib/server/http";

// GET /api/courses/slug/{slug} -> Course (students not enrolled get the outline without lesson content)
export const GET = route<RouteContext<"/api/courses/slug/[slug]">>(async (_req, ctx) => {
  const user = await requireUser();
  const id = await courseIdBySlug((await ctx.params).slug);
  if (!id) throw notFound();
  return courseForUser(user, await loadCourse(id));
});
