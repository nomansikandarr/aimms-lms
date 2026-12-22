import { connection } from "next/server";
import { route } from "@/lib/server/http";
import { googleEnabled } from "@/lib/server/google";

// GET /api/auth/providers -> { google } : which sign-in options the login and sign-up pages show
export const GET = route(async () => {
  await connection(); // read the env at request time, not at build time
  return { google: googleEnabled() };
});
