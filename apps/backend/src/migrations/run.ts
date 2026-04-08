import "dotenv/config";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { pg } from "../config/db.js";

const MIGRATIONS_DIR = join(__dirname, ".");

async function run(): Promise<void> {
  const client = await pg.connect();
  try {
    // Create tracking table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Load already-applied migrations
    const applied = await client.query("SELECT filename FROM schema_migrations");
    const appliedSet = new Set(applied.rows.map((r: { filename: string }) => r.filename));

    // Discover SQL migration files (sorted alphabetically)
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    let appliedCount = 0;
    let skippedCount = 0;

    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`[migration] skipping ${file} (already applied)`);
        skippedCount += 1;
        continue;
      }

      const sqlPath = join(MIGRATIONS_DIR, file);
      const sql = readFileSync(sqlPath, "utf-8");

      // Run each migration in a transaction for atomicity
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        console.log(`[migration] applied ${file}`);
        appliedCount += 1;
      } catch (err) {
        await client.query("ROLLBACK");
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error(`[migration] FAILED on ${file}: ${errorMsg}`);
        throw new Error(`Migration failed on file ${file}: ${errorMsg}`);
      }
    }

    console.log(
      `[migration] done — ${appliedCount} applied, ${skippedCount} skipped`,
    );
  } finally {
    client.release();
    await pg.end();
  }
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
