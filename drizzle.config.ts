import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// Migrations use the DIRECT (session-mode, port 5432) connection ONLY.
// DDL, advisory locks and prepared statements are not safe through a transaction-mode pooler.
const url = process.env.DIRECT_URL ?? "";
if (!url && process.argv.includes("migrate")) {
  throw new Error("DIRECT_URL is required for migrations (Supabase session mode, port 5432).");
}

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url },
});
