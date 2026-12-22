/**
 * Database commands (run with tsx):
 *   npm run db:migrate          create any missing tables from db/schema.sql
 *   npm run db:seed             replace all data with the demo data set
 *   npm run db:seed -- --force  same, even if the database holds non-demo users
 *   npm run db:admin -- <email> <password> [name]   create or reset an admin account
 * Reads .env.local / .env for the connection settings (see .env.example).
 */
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";
import { dbConfig } from "../db/config";
import { seedDemoData } from "../db/seed";
import { users as demoUsers } from "../db/seed-data";

for (const f of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(f);
  } catch {
    /* file is optional */
  }
}

/** [table, column, column definition] for columns added to existing tables. Keep in step with db/schema.sql. */
const ADDED_COLUMNS: [string, string, string][] = [
  ["users", "google_sub", "google_sub VARCHAR(64) NULL AFTER password_hash, ADD UNIQUE KEY uq_users_google (google_sub)"],
  ["users", "email_verified", "email_verified TINYINT(1) NOT NULL DEFAULT 1 AFTER google_sub"],
  ["users", "session_version", "session_version INT NOT NULL DEFAULT 0 AFTER email_verified"],
];

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const conn = await mysql.createConnection({ ...dbConfig(), multipleStatements: cmd === "migrate" });
  try {
    if (cmd === "migrate") {
      await conn.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
      // Columns added after a table first shipped (CREATE TABLE IF NOT EXISTS skips existing tables).
      for (const [table, column, ddl] of ADDED_COLUMNS) {
        const [has] = await conn.query<mysql.RowDataPacket[]>(
          "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
          [table, column],
        );
        if (!has.length) {
          await conn.query(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
          console.log(`Added ${table}.${column}.`);
        }
      }
      const [rows] = await conn.query<mysql.RowDataPacket[]>("SHOW TABLES");
      console.log(`Schema applied. ${rows.length} tables present.`);
    } else if (cmd === "seed") {
      const demoIds = new Set(demoUsers.map((u) => u.id));
      const [rows] = await conn.query<mysql.RowDataPacket[]>("SELECT id FROM users");
      const real = rows.filter((r) => !demoIds.has(r.id)).length;
      if (real && !args.includes("--force")) {
        console.error(`Refusing to seed: the database has ${real} non-demo user(s). Seeding deletes ALL data.`);
        console.error("Run `npm run db:seed -- --force` if you really want to wipe it.");
        process.exitCode = 1;
        return;
      }
      await seedDemoData(conn);
      console.log("Demo data loaded. Sign in with any seeded account and password 'aimms123'.");
    } else if (cmd === "admin") {
      const [email, password, name = "Administrator"] = args;
      if (!email || !password || password.length < 8) {
        console.error("Usage: npm run db:admin -- <email> <password (8+ chars)> [name]");
        process.exitCode = 1;
        return;
      }
      const hash = await bcrypt.hash(password, 10);
      const [res] = await conn.query<mysql.ResultSetHeader>(
        `INSERT INTO users (id, name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, '', 'admin', ?, ?)
         ON DUPLICATE KEY UPDATE role = 'admin', password_hash = VALUES(password_hash), session_version = session_version + 1`,
        [randomUUID(), name, email.trim().toLowerCase(), hash, new Date()],
      );
      console.log(res.affectedRows === 1 ? `Admin ${email} created.` : `Admin ${email} updated (password reset, role set to admin).`);
    } else {
      console.error("Usage: tsx scripts/db.ts <migrate|seed|admin>");
      process.exitCode = 1;
    }
  } finally {
    await conn.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
