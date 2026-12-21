import { endSession } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

// POST /api/auth/logout
export const POST = route(async () => {
  await endSession();
});
