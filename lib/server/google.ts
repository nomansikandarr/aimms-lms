import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { GoogleProfile } from "./accounts";

/**
 * "Sign in with Google" (OpenID Connect, authorization-code flow with PKCE).
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, and in production APP_URL (the site's public
 * address, e.g. https://lms.aimms.edu.pk) so the redirect URI matches the one registered with Google.
 */
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const COOKIE = "aimms_oauth";
const CALLBACK = "/api/auth/google/callback";

export function googleEnabled() {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && (process.env.APP_URL || process.env.NODE_ENV !== "production"));
}

const redirectUri = (req: Request) => `${(process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "")}${CALLBACK}`;
const b64url = (b: Buffer) => b.toString("base64url");

/** A failure the login page explains: cancelled, unverified email, or anything else. */
export class GoogleError extends Error {
  constructor(public code: "google_cancelled" | "google_unverified" | "google_failed", detail?: string) {
    super(detail ?? code);
  }
}

/** Build Google's consent URL and remember state, nonce and the PKCE verifier in a short-lived cookie. */
export async function googleAuthUrl(req: Request): Promise<string> {
  const state = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(32));
  (await cookies()).set(COOKIE, JSON.stringify({ state, nonce, verifier }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // sent on Google's top-level redirect back to us
    path: CALLBACK,
    maxAge: 10 * 60,
  });
  const u = new URL(AUTH_URL);
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: b64url(createHash("sha256").update(verifier).digest()),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return u.toString();
}

/** Handle Google's redirect back: check state, swap the code for an ID token, and verify it. */
export async function googleCallback(req: Request): Promise<GoogleProfile> {
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.delete({ name: COOKIE, path: CALLBACK });
  if (params.get("error")) throw new GoogleError(params.get("error") === "access_denied" ? "google_cancelled" : "google_failed", params.get("error")!);

  let saved: { state?: string; nonce?: string; verifier?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    /* treated as missing */
  }
  const code = params.get("code");
  if (!code || !saved.state || params.get("state") !== saved.state || !saved.verifier) throw new GoogleError("google_failed", "state mismatch or missing code");

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(req),
      grant_type: "authorization_code",
      code_verifier: saved.verifier,
    }),
  });
  const tokens = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!res.ok || !tokens.id_token) throw new GoogleError("google_failed", `token exchange: ${res.status} ${tokens.error ?? ""}`);

  const { payload } = await jwtVerify(tokens.id_token, JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID!,
  }).catch((e) => {
    throw new GoogleError("google_failed", `id token: ${e}`);
  });
  if (payload.nonce !== saved.nonce) throw new GoogleError("google_failed", "nonce mismatch");
  if (typeof payload.sub !== "string" || typeof payload.email !== "string") throw new GoogleError("google_failed", "id token without sub/email");
  if (payload.email_verified !== true) throw new GoogleError("google_unverified");
  return { sub: payload.sub, email: payload.email, name: typeof payload.name === "string" ? payload.name : "" };
}
