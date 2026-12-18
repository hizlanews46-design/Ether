import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const env = (k: string): string => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env ${k}`);
  return v;
};

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...extra },
  });

let cached: SupabaseClient | null = null;
export const admin = (): SupabaseClient => {
  if (!cached) {
    cached = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
};

export function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0];
    if (first && first.trim()) return first.trim();
  }
  return "unknown";
}

export interface AuthUser { id: string; email: string }

/** Zero-trust: every request is verified against Supabase Auth; the JWT is never trusted on its own. */
export async function authenticate(req: Request): Promise<AuthUser | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}

/** Atomic fixed-window limiter backed by Postgres (rate_limit_hit). Fails closed. */
export async function allow(key: string, limit: number, windowSec: number): Promise<boolean> {
  const { data, error } = await admin().rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window: windowSec });
  return !error && data === true;
}
