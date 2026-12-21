import { HttpError, route } from "@/lib/server/http";
import { verifyCertificate } from "@/lib/server/learning";

// GET /api/verify?number=AIMMS-2026-0001&cnic=... (public) -> VerifyResult
export const GET = route(async (req) => {
  const p = new URL(req.url).searchParams;
  const number = p.get("number")?.trim() ?? "";
  if (!number || number.length > 20) throw new HttpError(400, "invalid_number");
  return verifyCertificate(number, p.get("cnic")?.trim() || undefined);
});
