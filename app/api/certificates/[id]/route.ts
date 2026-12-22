import { requireAdmin, requireUser } from "@/lib/server/auth";
import { body, oneOf, route } from "@/lib/server/http";
import { certificateFor, setCertificateStatus } from "@/lib/server/learning";

type Ctx = RouteContext<"/api/certificates/[id]">;

// GET /api/certificates/{id} -> CertificateRow & { cnic? } (owner or admin)
export const GET = route<Ctx>(async (_req, ctx) => certificateFor(await requireUser(), (await ctx.params).id));

// PATCH /api/certificates/{id} (admin)  { status: "valid" | "revoked" } -> CertificateRow
export const PATCH = route<Ctx>(async (req, ctx) => {
  await requireAdmin();
  const status = oneOf((await body(req)).status, "status", ["valid", "revoked"] as const);
  return setCertificateStatus((await ctx.params).id, status);
});
