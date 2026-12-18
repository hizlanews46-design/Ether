import postgres from "postgres";

const url = process.env.DIRECT_URL;
if (!url) {
  console.error("DIRECT_URL is required (session mode, port 5432).");
  process.exit(1);
}
const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: node scripts/apply-sql.mjs <file.sql> [...]");
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => undefined });
try {
  for (const f of files) {
    await sql.file(f);
    console.log("applied", f);
  }
} finally {
  await sql.end();
}
