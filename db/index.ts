import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Runtime pool: DATABASE_URL -> Supabase Transaction mode (PgBouncer, port 6543).
 * - prepare:false   transaction-mode poolers cannot keep named prepared statements
 * - max:10          per-process ceiling (multiply by replica count when sizing the pooler)
 * - idle_timeout:20 release idle sockets after 20s so pods/functions do not hoard pooler slots
 * Migrations never use this client; they use DIRECT_URL (see drizzle.config.ts).
 */
let client: ReturnType<typeof postgres> | undefined;

export function pooledClient(): ReturnType<typeof postgres> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = postgres(url, { prepare: false, max: 10, idle_timeout: 20 });
  }
  return client;
}

export function getDb() {
  return drizzle(pooledClient(), { schema });
}

export async function pingDb(): Promise<boolean> {
  try {
    const c = pooledClient();
    await c`select 1`;
    return true;
  } catch {
    return false;
  }
}

export async function closeDb(): Promise<void> {
  if (client) {
    await client.end({ timeout: 5 });
    client = undefined;
  }
}
