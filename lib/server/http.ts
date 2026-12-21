import "server-only";

/** An error the client should see: becomes `{ error: code }` with this HTTP status. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export const notFound = () => new HttpError(404, "not_found");

/**
 * Wrap a Route Handler: returns JSON for plain values, 204 for undefined, and turns
 * HttpError into `{ error }` with its status. Anything else is logged and becomes a 500
 * without leaking details.
 */
export function route<C = unknown>(fn: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return out === undefined ? new Response(null, { status: 204 }) : Response.json(out);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.code }, { status: e.status });
      console.error("[api]", req.method, new URL(req.url).pathname, e);
      return Response.json({ error: "server_error" }, { status: 500 });
    }
  };
}

/** Parse a JSON request body as an object. */
export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "bad_request");
}

// ------------------------------------------------------------ validation
const bad = (field: string) => new HttpError(400, `invalid_${field}`);

/** Required trimmed string, 1..max chars. */
export function str(v: unknown, field: string, max = 200): string {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max) throw bad(field);
  return v.trim();
}

/** Optional trimmed string: "" / null / undefined become null. */
export function optStr(v: unknown, field: string, max = 200): string | null {
  if (v == null || (typeof v === "string" && !v.trim())) return null;
  return str(v, field, max);
}

export function int(v: unknown, field: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw bad(field);
  return v;
}

export function oneOf<T extends string>(v: unknown, field: string, allowed: readonly T[]): T {
  if (!allowed.includes(v as T)) throw bad(field);
  return v as T;
}

export function direction(v: unknown): -1 | 1 {
  if (v !== -1 && v !== 1) throw bad("direction");
  return v;
}

/** True where the dev "Continue as…" logins and the data reset are allowed. */
export const DEMO_ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO === "1";
