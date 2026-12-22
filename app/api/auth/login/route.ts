import { headers } from "next/headers";
import { assertNotThrottled, clearLoginFailures, recordLoginFailure, startSession, throttleKeys, verifyLogin } from "@/lib/server/auth";
import { body, HttpError, route, str } from "@/lib/server/http";

/** The client's IP as the hosting proxy reports it (first X-Forwarded-For entry). */
async function clientIp() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
  return ip || null;
}

// POST /api/auth/login  { email, password } -> User (and sets the session cookie)
// 429 too_many_attempts after 5 failures for one email (or 30 from one IP) in 15 minutes.
export const POST = route(async (req) => {
  const b = await body(req);
  const email = str(b.email, "email", 190);
  const keys = throttleKeys(email, await clientIp());
  await assertNotThrottled(keys);
  try {
    const user = await verifyLogin(email, typeof b.password === "string" ? b.password : "");
    await clearLoginFailures(email);
    await startSession(user.id);
    return user;
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) await recordLoginFailure(keys);
    throw e;
  }
});
