import pgLib from "pg";
import mongoose from "mongoose";
import Redis from "ioredis";

const { Pool } = pgLib;

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const MONGODB_URI = process.env.MONGODB_URI ?? "";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

export const pg = new Pool({
  connectionString: DATABASE_URL,
  max: 20,
});

export const redis = new Redis(REDIS_URL, {
  lazyConnect: true,
});

export async function connectAll(): Promise<void> {
  if (DATABASE_URL) {
    const client = await pg.connect();
    client.release();
  }
  if (MONGODB_URI) {
    await mongoose.connect(MONGODB_URI);
  }
  if (REDIS_URL) {
    await redis.connect();
  }
}

export { mongoose };
