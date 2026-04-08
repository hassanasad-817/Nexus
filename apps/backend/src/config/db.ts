import pgLib from "pg";
import mongoose from "mongoose";
import Redis from "ioredis";

const { Pool } = pgLib;

/** Prefer POSTGRES_URL; DATABASE_URL kept for older .env files */
const DATABASE_URL =
  process.env.POSTGRES_URL?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  "";

const MONGODB_URI =
  process.env.MONGO_URL?.trim() || process.env.MONGODB_URI?.trim() || "";

/**
 * TCP Redis URL for ioredis + BullMQ.
 * - Set REDIS_URL explicitly (e.g. redis://localhost:6379 or rediss://… from Upstash), or
 * - Set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (REST URL host + token as Redis password).
 * @see https://upstash.com/docs/redis/integrations/bullmq
 */
function getRedisConnectionUrl(): string {
  const explicit = process.env.REDIS_URL?.trim();
  if (explicit) return explicit;

  const restUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (restUrl && token) {
    try {
      const u = new URL(restUrl);
      const host = u.hostname;
      return `rediss://default:${encodeURIComponent(token)}@${host}:6379`;
    } catch {
      // fall through
    }
  }

  return "redis://localhost:6379";
}

const REDIS_URL = getRedisConnectionUrl();

export const pg = new Pool({
  connectionString: DATABASE_URL,
  max: 20,
});

/** BullMQ + app cache; Upstash-compatible options */
export const redis = new Redis(REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

/** Avoid calling connect() twice (tsx watch / duplicate boot throws "already connecting/connected"). */
async function ensureRedisConnected(): Promise<void> {
  if (!REDIS_URL) return;

  const status = redis.status;
  if (status === "ready") return;

  if (status === "connecting" || status === "connect" || status === "reconnecting") {
    await new Promise<void>((resolve, reject) => {
      const onReady = () => {
        redis.off("error", onError);
        resolve();
      };
      const onError = (err: Error) => {
        redis.off("ready", onReady);
        reject(err);
      };
      redis.once("ready", onReady);
      redis.once("error", onError);
    });
    return;
  }

  try {
    await redis.connect();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("already connecting") || msg.includes("already connected")) {
      await new Promise<void>((resolve, reject) => {
        if (redis.status === "ready") {
          resolve();
          return;
        }
        const onReady = () => {
          redis.off("error", onError);
          resolve();
        };
        const onError = (e: Error) => {
          redis.off("ready", onReady);
          reject(e);
        };
        redis.once("ready", onReady);
        redis.once("error", onError);
      });
      return;
    }
    throw err;
  }
}

export async function connectAll(): Promise<void> {
  if (DATABASE_URL) {
    const client = await pg.connect();
    client.release();
  }
  if (MONGODB_URI) {
    await mongoose.connect(MONGODB_URI);
  }
  // Redis uses lazyConnect — do not block HTTP boot on DNS/network (e.g. EAI_AGAIN to Upstash).
  // ioredis connects on first command; we optionally warm-connect in the background.
  void ensureRedisConnected().catch((err) => {
    // eslint-disable-next-line no-console
    console.warn(
      "[db] Redis unreachable at boot (sessions/cache/queues retry on first use). Check network, VPN, or set REDIS_URL=redis://127.0.0.1:6379 for local Redis.",
      err instanceof Error ? err.message : err,
    );
  });
}

export { mongoose };
