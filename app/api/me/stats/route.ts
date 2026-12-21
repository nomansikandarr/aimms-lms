import { requireStudent } from "@/lib/server/auth";
import { route } from "@/lib/server/http";
import { myStats } from "@/lib/server/learning";

// GET /api/me/stats -> StudentStats
export const GET = route(async () => myStats((await requireStudent()).id));
