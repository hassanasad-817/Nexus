import express from "express";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import type { Request, Response, NextFunction } from "express";
import { connectAll } from "./config/db.js";
import { authRouter } from "./auth/auth.controller.js";
import { agentRouter } from "./agent/agent.controller.js";
import { ingestRouter } from "./ingest/ingest.controller.js";
import { userRouter } from "./user/user.controller.js";
import { dashboardRouter } from "./dashboard/dashboard.controller.js";
import { automationRouter } from "./automation/automation.controller.js";

const app = express();

app.use(helmet());
app.use(compression());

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

export async function boot(port: number = Number(process.env.PORT ?? 3000)) {
  await connectAll();
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Backend listening on port ${port}`);
  });
}

