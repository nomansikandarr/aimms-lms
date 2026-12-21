import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { User } from "@/lib/types";
import { iso, one, type Db, type Row } from "./db";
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

/** Set the signed, httpOnly session cookie (Route Handlers only). */
export async function startSession(userId: string) {
  const token = await new SignJWT({})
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
    return payload.sub ? await findUserById(payload.sub) : null;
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
