import { requireStudent } from "@/lib/server/auth";
import { body, HttpError, route } from "@/lib/server/http";
import { setLessonComplete } from "@/lib/server/learning";

// POST /api/me/lessons/{id}/complete  { completed } -> { enrollment, certificate? }
export const POST = route<RouteContext<"/api/me/lessons/[id]/complete">>(async (req, ctx) => {
  const user = await requireStudent();
  const { completed } = await body(req);
  if (typeof completed !== "boolean") throw new HttpError(400, "invalid_completed");
  return setLessonComplete(user, (await ctx.params).id, completed);
});
