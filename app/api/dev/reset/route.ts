import { seedDemoData } from "@/db/seed";
import { pool } from "@/lib/server/db";
import { DEMO_ENABLED, HttpError, route } from "@/lib/server/http";

// POST /api/dev/reset -> reload the demo data. Development / NEXT_PUBLIC_DEMO=1 only.
export const POST = route(async () => {
  if (!DEMO_ENABLED) throw new HttpError(404, "not_found");
  const conn = await pool().getConnection();
  try {
    await seedDemoData(conn);
  } finally {
    conn.release();
  }
});
