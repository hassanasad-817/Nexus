import express from "express";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import type { Request, Response, NextFunction } from "express";
import { connectAll, pg } from "./config/db.js";
import { getEnv } from "./config/env.js";
import { authRouter } from "./auth/auth.controller.js";
import { agentRouter } from "./agent/agent.controller.js";
import { ingestRouter } from "./ingest/ingest.controller.js";
import { userRouter } from "./user/user.controller.js";
import { dashboardRouter } from "./dashboard/dashboard.controller.js";
import { automationRouter } from "./automation/automation.controller.js";

const app = express();

const serverStartedAt = Date.now();

/** Liveness: process is up (before rate limit). */
app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "nexus-backend",
    uptimeSec: Math.round(process.uptime()),
    startedAt: new Date(serverStartedAt).toISOString(),
  });
});

/** Readiness: Postgres responds (before rate limit). */
app.get("/health/ready", async (_req, res) => {
  try {
    await pg.query("SELECT 1 AS ok");
    res.json({ ok: true, postgres: "up" });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(503).json({ ok: false, postgres: "down", error: message });
  }
});

app.use(helmet());
app.use(compression());

// CORS configuration: allow only specific origins from env var
const env = getEnv();
const isDevelopment = env.NODE_ENV === "development";
const defaultOrigins = isDevelopment
  ? "http://localhost:3000,http://localhost:8081"
  : ""; // Empty in production; must be explicitly set via env var
const allowedOrigins = (process.env.ALLOWED_ORIGINS || defaultOrigins)
  .split(",")
  .map((o) => o.trim())
  .filter((o) => o.length > 0);

app.use((req, res, next) => {
  const origin = req.headers.origin ?? "";
  const isOriginAllowed =
    allowedOrigins.includes(origin) ||
    (isDevelopment && allowedOrigins.includes("*"));

  if (isOriginAllowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.setHeader("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") {
    res.status(204).send("");
  } else {
    next();
  }
});

// Use JSON body parser for all routes except the gzipped ingest endpoint
app.use((req, res, next) => {
  if (req.path === "/ingest/batch") {
    return next();
  }
  return express.json({
    limit: "1mb",
  })(req, res, next);
});

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(globalLimiter);

app.use(authRouter);
app.use(agentRouter);
app.use(ingestRouter);
app.use(userRouter);
app.use(dashboardRouter);
app.use("/automations", automationRouter);

// Global error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: message, code: "INTERNAL_ERROR" });
  },
);

import { startWorker } from "./agent/worker.js";

export async function boot(port: number = Number(process.env.PORT ?? 3000)) {
  await connectAll();
  startWorker();
  console.log("[worker] BullMQ automation worker started");
  app.listen(port, "0.0.0.0", () => {
    // eslint-disable-next-line no-console
    console.log(`Backend listening on http://0.0.0.0:${port} (LAN devices use your PC IP)`);
  });
}

