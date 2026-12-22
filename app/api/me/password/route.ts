import { changeOwnPassword, requireUser } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

// POST /api/me/password  { currentPassword, newPassword }
// 400 wrong_password / invalid_password. Signs out the user's other sessions.
export const POST = route(async (req) => {
  const user = await requireUser();
  const b = await body(req);
  await changeOwnPassword(user, b.currentPassword, b.newPassword);
});
