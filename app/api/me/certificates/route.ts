import { requireStudent } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { myCertificates } from "@/lib/server/learning";

// GET /api/me/certificates -> CertificateRow[]
export const GET = route(async () => myCertificates((await requireStudent()).id));
