import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { dbConfig } from "@/db/config";

export type Db = Pool | PoolConnection;
export type Row = Record<string, unknown>;

// One pool per server process (kept on globalThis so dev hot-reload doesn't leak pools).
// Shared hosting caps MySQL connections, so the pool stays small; raise DB_POOL_SIZE if needed.
const g = globalThis as unknown as { __aimmsPool?: Pool };
export function pool(): Pool {
  return (g.__aimmsPool ??= mysql.createPool({
    ...dbConfig(),
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 5),
    waitForConnections: true,
    enableKeepAlive: true,
  }));
}

/** SELECT: returns rows. Values are escaped by mysql2; arrays expand for `IN (?)`. */
export async function q<T = Row>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  const [rows] = await db.query<RowDataPacket[]>(sql, params);
  return rows as T[];
}

/** First row or undefined. */
export async function one<T = Row>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T | undefined> {
  return (await q<T>(sql, params, db))[0];
}

/** INSERT / UPDATE / DELETE. */
export async function exec(sql: string, params: unknown[] = [], db: Db = pool()): Promise<ResultSetHeader> {
  const [res] = await db.query<ResultSetHeader>(sql, params);
  return res;
}

/** Run `fn` in a transaction on one connection; rolls back on any error. */
export async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await pool().getConnection();
  try {
    await c.beginTransaction();
    const result = await fn(c);
    await c.commit();
    return result;
  } catch (e) {
    await c.rollback().catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export const isDuplicate = (e: unknown) => (e as { code?: string })?.code === "ER_DUP_ENTRY";

/** DATETIME → ISO string (undefined for NULL). */
export function iso(v: unknown): string | undefined {
  if (v == null) return undefined;
  return (v instanceof Date ? v : new Date(String(v))).toISOString();
}

/** TEXT column holding JSON (MySQL and MariaDB both return a string). */
export function json<T>(v: unknown): T {
  return (typeof v === "string" ? JSON.parse(v) : v) as T;
}
