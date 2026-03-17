import "dotenv/config";
import { boot } from "./app.js";
import { getEnv } from "./config/env.js";

async function main(): Promise<void> {
  const env = getEnv();
  await boot(env.PORT);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[boot] failed:", err);
  process.exit(1);
});

