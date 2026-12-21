import { requireStudent } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { continueLearning } from "@/lib/server/learning";

// GET /api/me/continue -> EnrollmentWithCourse | null
export const GET = route(async () => continueLearning((await requireStudent()).id));
