import { startSession, toUser } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { body, DEMO_ENABLED, HttpError, oneOf, route } from "@/lib/server/http";

// POST /api/auth/demo  { role } -> signs in as the first account with that role.
// Development / NEXT_PUBLIC_DEMO=1 only: anyone could become admin with this.
export const POST = route(async (req) => {
  if (!DEMO_ENABLED) throw new HttpError(404, "not_found");
  const role = oneOf((await body(req)).role, "role", ["admin", "student"] as const);
  const r = await one("SELECT id, name, email, phone, cnic, city, role, created_at FROM users WHERE role = ? ORDER BY created_at LIMIT 1", [role]);
  if (!r) throw new HttpError(404, "not_found");
  await startSession(String(r.id));
  return toUser(r);
});
