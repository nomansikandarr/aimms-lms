import { connection } from "next/server";
import { redirect } from "next/navigation";
import { googleSignIn } from "@/lib/server/accounts";
import { startSession } from "@/lib/server/auth";
import { googleCallback, googleEnabled, GoogleError } from "@/lib/server/google";

// GET /api/auth/google/callback?code&state -> signs in (creating or linking the account), then
// redirects to the dashboard; on failure redirects to /login?error=google_cancelled|google_unverified|google_failed
export async function GET(req: Request) {
  await connection(); // per request, never prerendered
  if (!googleEnabled()) return Response.json({ error: "not_found" }, { status: 404 });
  let target: string;
  try {
    const user = await googleSignIn(await googleCallback(req));
    await startSession(user.id);
    target = user.role === "admin" ? "/admin" : "/dashboard";
  } catch (e) {
    const code = e instanceof GoogleError ? e.code : "google_failed";
    if (code === "google_failed") console.error("[google]", e);
    target = `/login?error=${code}`;
  }
  redirect(target);
}
