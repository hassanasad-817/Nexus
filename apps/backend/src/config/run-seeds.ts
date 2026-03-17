import "dotenv/config";
import { readFileSync } from "fs";
import { join } from "path";
import { pg } from "./db.js";

async function run(): Promise<void> {
  const sqlPath = join(__dirname, "seeds.sql");
  const sql = readFileSync(sqlPath, "utf-8");

  const client = await pg.connect();
  try {
    await client.query(sql);
    console.log("Seeds completed successfully.");
  } finally {
    client.release();
    await pg.end();
  }
}

run().catch((err) => {
  console.error("Seeds failed:", err);
  process.exit(1);
});
