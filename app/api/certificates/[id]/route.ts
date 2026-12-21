import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { certificateFor } from "@/lib/server/learning";

// GET /api/certificates/{id} -> CertificateRow & { cnic? } (owner or admin)
export const GET = route<RouteContext<"/api/certificates/[id]">>(async (_req, ctx) => certificateFor(await requireUser(), (await ctx.params).id));
