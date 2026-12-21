import { requireAdmin } from "@/lib/server/auth";
import { deleteModule, renameModule } from "@/lib/server/courses";
import { body, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/modules/[id]">;

// PATCH /api/modules/{id}  { title } (admin)
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  await renameModule((await ctx.params).id, (await body(req)).title);
});

// DELETE /api/modules/{id} (admin)
export const DELETE = route<Ctx>(async (_req, ctx) => {
  await requireAdmin();
  await deleteModule((await ctx.params).id);
});
