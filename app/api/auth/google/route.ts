import { connection } from "next/server";
import { redirect } from "next/navigation";
import { googleAuthUrl, googleEnabled } from "@/lib/server/google";

// GET /api/auth/google -> redirect to Google's sign-in (404 unless Google sign-in is configured)
export async function GET(req: Request) {
  await connection(); // per request: reads env and sets a cookie
  if (!googleEnabled()) return Response.json({ error: "not_found" }, { status: 404 });
  redirect(await googleAuthUrl(req));
}
