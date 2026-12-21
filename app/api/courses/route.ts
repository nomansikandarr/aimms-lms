import { requireAdmin } from "@/lib/server/auth";
import { createCourse, listCourseSummaries } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

// GET /api/courses (admin) -> CourseSummary[]
export const GET = route(async () => {
  await requireAdmin();
  return listCourseSummaries();
});

// POST /api/courses (admin) -> Course
export const POST = route(async (req) => {
  await requireAdmin();
  return createCourse(await body(req));
});
