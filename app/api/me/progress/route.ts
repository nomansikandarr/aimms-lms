import { requireStudent } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { completedLessonIds } from "@/lib/server/learning";

// GET /api/me/progress -> completed lesson ids
export const GET = route(async () => completedLessonIds((await requireStudent()).id));
