import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { User } from "@/lib/types";
import { exec, iso, one, type Db, type Row } from "./db";
import { HttpError } from "./http";

const COOKIE = "aimms_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET is missing or shorter than 32 characters (see .env.example).");
  return new TextEncoder().encode(s);
}

export function toUser(r: Row): User {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone ?? ""),
    cnic: (r.cnic as string | null) ?? undefined,
    city: (r.city as string | null) ?? undefined,
    role: r.role as User["role"],
    createdAt: iso(r.created_at)!,
  };
}

const USER_COLS = "id, name, email, phone, cnic, city, role, created_at";

export async function findUserById(id: string, db?: Db): Promise<User | null> {
  const r = await one(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [id], db);
  return r ? toUser(r) : null;
}

let dummy: Promise<string> | undefined;
const dummyHash = () => (dummy ??= bcrypt.hash("not-a-real-password", 10));

/** Check email + password. Same error for unknown email and wrong password. */
export async function verifyLogin(email: string, password: string): Promise<User> {
  const r = await one(`SELECT ${USER_COLS}, password_hash FROM users WHERE email = ?`, [email.trim().toLowerCase()]);
  // Compare against a dummy hash when the email is unknown so timing doesn't reveal which emails exist.
  const hash = (r?.password_hash as string | undefined) ?? (await dummyHash());
  const ok = await bcrypt.compare(password, hash);
  if (!r || !ok) throw new HttpError(401, "invalid_credentials");
  return toUser(r);
}

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

/** New passwords: 8–72 characters (bcrypt ignores anything past 72 bytes). */
export function newPassword(v: unknown, field = "password"): string {
  if (typeof v !== "string" || v.length < 8 || new TextEncoder().encode(v).length > 72) throw new HttpError(400, `invalid_${field}`);
  return v;
}

/** Change your own password. Signs out your other sessions and keeps this one. */
export async function changeOwnPassword(user: User, current: unknown, next: unknown) {
  const r = await one("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!r || typeof current !== "string" || !(await bcrypt.compare(current, String(r.password_hash)))) throw new HttpError(400, "wrong_password");
  await setPassword(user.id, newPassword(next, "newPassword"));
  await startSession(user.id);
}

/** Store a new password and invalidate every existing session of that user. */
export async function setPassword(userId: string, password: string) {
  const res = await exec("UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?", [await hashPassword(password), userId]);
  if (!res.affectedRows) throw new HttpError(404, "not_found");
}

// --------------------------------------------------------- login throttling
// After too many failures in the window, sign-in is refused (429) until the window passes.
// Counted per email (stops guessing one account) and per IP (stops spraying many accounts).
const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { email: 5, ip: 30 } as const;

export function throttleKeys(email: string, ip: string | null) {
  const keys = [`email:${email.trim().toLowerCase()}`.slice(0, 200)];
  if (ip) keys.push(`ip:${ip}`.slice(0, 200));
  return keys;
}

export async function assertNotThrottled(keys: string[]) {
  const since = new Date(Date.now() - WINDOW_MS);
  for (const k of keys) {
    const r = await one<{ n: number }>("SELECT COUNT(*) AS n FROM login_failures WHERE k = ? AND failed_at > ?", [k, since]);
    if (Number(r?.n ?? 0) >= (k.startsWith("ip:") ? LIMITS.ip : LIMITS.email)) throw new HttpError(429, "too_many_attempts");
  }
}

export async function recordLoginFailure(keys: string[]) {
  const now = new Date();
  for (const k of keys) await exec("INSERT INTO login_failures (k, failed_at) VALUES (?, ?)", [k, now]);
  await exec("DELETE FROM login_failures WHERE failed_at < ?", [new Date(now.getTime() - 24 * 60 * 60 * 1000)]);
}

/** A successful sign-in clears that email's failures (not the IP's). */
export async function clearLoginFailures(email: string) {
  await exec("DELETE FROM login_failures WHERE k = ?", [throttleKeys(email, null)[0]]);
}

/** Set the signed, httpOnly session cookie (Route Handlers only). */
export async function startSession(userId: string) {
  const v = await one("SELECT session_version FROM users WHERE id = ?", [userId]);
  const token = await new SignJWT({ v: Number(v?.session_version ?? 0) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in user, re-read from the database on every request (so deleted users lose access). */
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const r = await one(`SELECT ${USER_COLS}, session_version FROM users WHERE id = ?`, [payload.sub]);
    // A password change or reset bumps session_version, which ends older sessions.
    if (!r || Number(r.session_version) !== Number(payload.v ?? 0)) return null;
    return toUser(r);
  } catch {
    return null; // expired or tampered
  }
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "unauthorized");
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") throw new HttpError(403, "forbidden");
  return u;
}

export async function requireStudent(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "student") throw new HttpError(403, "forbidden");
  return u;
}
