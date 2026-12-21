import { enroll, listEnrollments } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

// GET /api/admin/enrollments -> EnrollmentRow[]
export const GET = route(async () => {
  await requireAdmin();
  return listEnrollments();
});

// POST /api/admin/enrollments  { userId, courseId } -> Enrollment
export const POST = route(async (req) => {
  await requireAdmin();
  return enroll(await body(req));
});
