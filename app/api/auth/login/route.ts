import { startSession, verifyLogin } from "@/lib/server/auth";
import { body, route, str } from "@/lib/server/http";

// POST /api/auth/login  { email, password } -> User (and sets the session cookie)
export const POST = route(async (req) => {
  const b = await body(req);
  const user = await verifyLogin(str(b.email, "email", 190), typeof b.password === "string" ? b.password : "");
  await startSession(user.id);
  return user;
});
