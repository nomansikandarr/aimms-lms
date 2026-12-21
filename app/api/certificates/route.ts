import { requireAdmin } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { allCertificates } from "@/lib/server/learning";

// GET /api/certificates (admin) -> CertificateRow[]
export const GET = route(async () => {
  await requireAdmin();
  return allCertificates();
});
