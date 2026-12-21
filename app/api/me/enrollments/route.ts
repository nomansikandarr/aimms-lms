import { requireStudent } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { myEnrollments } from "@/lib/server/learning";

// GET /api/me/enrollments -> EnrollmentWithCourse[]
export const GET = route(async () => {
  const user = await requireStudent();
  return (await myEnrollments(user.id)).map(({ lastActivity: _, ...e }) => e);
});
