import "dotenv/config";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { pg } from "../config/db.js";

const MIGRATIONS_DIR = join(__dirname, ".");

async function run(): Promise<void> {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const client = await pg.connect();
  try {
    for (const file of files) {
      const sqlPath = join(MIGRATIONS_DIR, file);
      const sql = readFileSync(sqlPath, "utf-8");
      await client.query(sql);
      console.log(`Migration ${file} completed successfully.`);
    }
  } finally {
    client.release();
    await pg.end();
  }
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
