import { selfSignup } from "@/lib/server/accounts";
import { startSession } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

// POST /api/auth/signup  { name, email, phone, password, cnic?, city? } -> User (signed in)
// 409 email_taken, 400 invalid_<field>, 429 too_many_attempts (10 sign-ups per IP per hour)
export const POST = route(async (req) => {
  const user = await selfSignup(await body(req));
  await startSession(user.id);
  return user;
});
