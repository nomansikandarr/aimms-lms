import { adminStats } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

// GET /api/admin/stats -> AdminStats
export const GET = route(async () => {
  await requireAdmin();
  return adminStats();
});
