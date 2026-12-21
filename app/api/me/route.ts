import { requireUser } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

// GET /api/me -> the signed-in user, or 401
export const GET = route(async () => requireUser());
