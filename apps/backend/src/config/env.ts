import { z } from "zod";

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    PORT: z
      .string()
      .default("3000")
      .transform((v) => Number(v))
      .refine((v) => Number.isFinite(v) && v > 0, "PORT must be a positive number"),

    /** Prefer this; `DATABASE_URL` is also read in db.ts for compatibility */
    POSTGRES_URL: z.string().min(1, "POSTGRES_URL is required"),
    MONGO_URL: z.string().min(1, "MONGO_URL is required"),

    /** TCP Redis URL (e.g. redis://localhost:6379 or rediss://… for Upstash). */
    REDIS_URL: z.string().optional(),
    /** If REDIS_URL is omitted, host + token are used to build a rediss:// URL for ioredis/BullMQ */
    UPSTASH_REDIS_REST_URL: z.string().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),

    GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  })
  .superRefine((data, ctx) => {
    const hasTcp = !!data.REDIS_URL?.trim();
    const hasUpstash =
      !!data.UPSTASH_REDIS_REST_URL?.trim() && !!data.UPSTASH_REDIS_REST_TOKEN?.trim();
    if (!hasTcp && !hasUpstash) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Set REDIS_URL, or set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN",
        path: ["REDIS_URL"],
      });
    }
  });

export type Env = z.infer<typeof EnvSchema> & { PORT: number };

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const raw = {
    NODE_ENV: process.env.NODE_ENV,
    PORT: process.env.PORT ?? "3000",
    POSTGRES_URL: process.env.POSTGRES_URL ?? process.env.DATABASE_URL,
    MONGO_URL: process.env.MONGO_URL ?? process.env.MONGODB_URI,
    REDIS_URL: process.env.REDIS_URL,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    JWT_SECRET: process.env.JWT_SECRET,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };

  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error("Invalid environment configuration:");
    for (const issue of parsed.error.issues) {
      // eslint-disable-next-line no-console
      console.error(`- ${issue.path.join(".")}: ${issue.message}`);
    }
    throw new Error("Environment validation failed. See logs for details.");
  }

  cachedEnv = parsed.data as Env;
  return cachedEnv;
}

