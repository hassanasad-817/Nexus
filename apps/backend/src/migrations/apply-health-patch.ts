/**
 * One-off: apply 005_ensure_user_health_columns.sql without re-running 001.
 * Usage: pnpm exec tsx src/migrations/apply-health-patch.ts
 */
import "dotenv/config";
import { readFileSync } from "fs";
import { join } from "path";
import { pg } from "../config/db.js";

const sqlPath = join(__dirname, "005_ensure_user_health_columns.sql");

async function main(): Promise<void> {
  const sql = readFileSync(sqlPath, "utf-8");
  const client = await pg.connect();
  try {
    await client.query(sql);
    console.log("005_ensure_user_health_columns.sql applied successfully.");
  } finally {
    client.release();
    await pg.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
