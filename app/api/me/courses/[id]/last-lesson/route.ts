import { requireStudent } from "@/lib/server/auth";
import { body, route, str } from "@/lib/server/http";
import { setLastLesson } from "@/lib/server/learning";

// POST /api/me/courses/{id}/last-lesson  { lessonId }
export const POST = route<RouteContext<"/api/me/courses/[id]/last-lesson">>(async (req, ctx) => {
  const user = await requireStudent();
  await setLastLesson(user.id, (await ctx.params).id, str((await body(req)).lessonId, "lessonId", 36));
});
