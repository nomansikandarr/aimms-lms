import type { PoolOptions } from "mysql2/promise";

/**
 * MySQL connection settings, read from the environment.
 * Use either DATABASE_URL (mysql://user:pass@host:3306/dbname)
 * or the separate DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME values
 * that Hostinger's hPanel shows for a database.
 * Shared by the Next.js server and the db:* scripts, so it must not import "server-only".
 */
export function dbConfig(): PoolOptions {
  const common: PoolOptions = {
    timezone: "Z", // store and read DATETIME values as UTC
    charset: "utf8mb4",
    dateStrings: false,
    // MySQL 8 accounts using caching_sha2_password need the server's RSA key on a non-TLS
    // connection. Only enable when the database is on the same machine or a trusted network.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "1",
    // DB_SSL=1 encrypts the connection (verifying the server certificate), e.g. for Remote MySQL.
    ssl: process.env.DB_SSL === "1" ? {} : undefined,
  };
  const url = process.env.DATABASE_URL;
  if (url) return { ...common, uri: url };
  if (!process.env.DB_USER || !process.env.DB_NAME) {
    throw new Error("Database not configured: set DATABASE_URL, or DB_HOST, DB_USER, DB_PASSWORD and DB_NAME.");
  }
  return {
    ...common,
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME,
  };
}
