import "server-only";
import { randomUUID } from "node:crypto";
import type { User } from "@/lib/types";
import { exec, isDuplicate, one, tx } from "./db";
import { HttpError } from "./http";
import { clientIp, hashPassword, newPassword, NO_PASSWORD, rateLimit, toUser } from "./auth";
import { studentFields } from "./admin";

const USER_SELECT = `SELECT id, name, email, phone, cnic, city, role, created_at,
  (password_hash <> '${NO_PASSWORD}') AS has_password, (google_sub IS NOT NULL) AS has_google FROM users`;

const userById = async (id: string) => toUser((await one(`${USER_SELECT} WHERE id = ?`, [id]))!);

/**
 * A student creates their own account with email and password. The email isn't verified
 * (no mail is sent), so the account gets no special trust: it starts with no enrollments.
 * At most 10 sign-ups per IP per hour.
 */
export async function selfSignup(b: Record<string, unknown>): Promise<User> {
  const f = studentFields(b);
  const password = newPassword(b.password);
  const ip = await clientIp();
  if (ip) await rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000);
  const id = randomUUID();
  try {
    await exec(
      "INSERT INTO users (id, name, email, phone, cnic, city, role, password_hash, email_verified, created_at) VALUES (?,?,?,?,?,?, 'student', ?, 0, ?)",
      [id, f.name, f.email, f.phone, f.cnic, f.city, await hashPassword(password), new Date()],
    );
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "email_taken");
    throw e;
  }
  return userById(id);
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

/**
 * Sign in with a verified Google identity:
 * 1. the account already linked to this Google id, else
 * 2. the account with this email, which gets linked. If that account was a self sign-up whose
 *    email was never verified, its password is removed and its sessions ended: whoever chose that
 *    password may not own the email (they can set a new one later from Change password), else
 * 3. a new student account without a password.
 */
export async function googleSignIn(p: GoogleProfile): Promise<User> {
  const email = p.email.trim().toLowerCase();
  const id = await tx(async (c) => {
    const bySub = await one("SELECT id FROM users WHERE google_sub = ? FOR UPDATE", [p.sub], c);
    if (bySub) return String(bySub.id);
    const byEmail = await one("SELECT id, email_verified FROM users WHERE email = ? FOR UPDATE", [email], c);
    if (byEmail) {
      if (Number(byEmail.email_verified)) await exec("UPDATE users SET google_sub = ? WHERE id = ?", [p.sub, byEmail.id], c);
      else
        await exec(
          "UPDATE users SET google_sub = ?, email_verified = 1, password_hash = ?, session_version = session_version + 1 WHERE id = ?",
          [p.sub, NO_PASSWORD, byEmail.id],
          c,
        );
      return String(byEmail.id);
    }
    const newId = randomUUID();
    await exec(
      "INSERT INTO users (id, name, email, phone, role, password_hash, google_sub, email_verified, created_at) VALUES (?,?,?, '', 'student', ?, ?, 1, ?)",
      [newId, (p.name.trim() || email.split("@")[0]).slice(0, 120), email, NO_PASSWORD, p.sub, new Date()],
      c,
    );
    return newId;
  });
  return userById(id);
}
