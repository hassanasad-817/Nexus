import { Router, Request, Response } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { pg } from "../config/db.js";
import { AiMemory } from "../config/models.js";
import { processMessage } from "./agent.service.js";

const router = Router();

const messageSchema = z.object({
  message: z.string().min(1).max(4000),
});

const historyQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform((v) => Number(v))
    .optional(),
});

const perUserLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req: Request) => req.userId ?? req.ip,
  handler: (_req, res) => {
    res.status(429).json({
      error: "Too many requests to agent",
      code: "RATE_LIMITED",
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post(
  "/agent/message",
  requireAuth,
  perUserLimiter,
  (req: Request, res: Response, next) => {
    const result = messageSchema.safeParse(req.body);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const path = issue.path.join(".");
        if (!fields[path]) fields[path] = issue.message;
      }
      res.status(400).json({
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        fields,
      });
      return;
    }
    req.body = result.data;
    next();
  },
  async (req: Request, res: Response) => {
    const { message } = req.body as z.infer<typeof messageSchema>;
    const userId = req.userId!;

    try {
      await processMessage(userId, message, res);
    } catch (err) {
      if (res.headersSent) {
        try {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              error:
                err instanceof Error ? err.message : "Unexpected agent error",
            })}\n\n`,
          );
          res.write(`event: done\ndata: ${JSON.stringify({ ok: false })}\n\n`);
          res.end();
        } catch {
          // ignore
        }
      } else {
        res.status(500).json({
          error:
            err instanceof Error ? err.message : "Unexpected agent error",
          code: "AGENT_ERROR",
        });
      }
    }
  },
);

router.get("/agent/history", requireAuth, async (req: Request, res: Response) => {
  const parsed = historyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid query",
      code: "VALIDATION_ERROR",
    });
    return;
  }

  const { cursor, limit } = parsed.data;
  const pageSize = Math.min(limit ?? 30, 100);
  const userId = req.userId!;

  const params: unknown[] = [userId];
  let where = "WHERE user_id = $1";
  if (cursor) {
    params.push(cursor);
    where += ` AND id < $2`;
  }

  const sql = `
    SELECT id, role, content, tool_calls, created_at
    FROM conversation_history
    ${where}
    ORDER BY id DESC
    LIMIT ${pageSize + 1}
  `;

  const result = await pg.query(sql, params);
  const rows = result.rows;

  const hasMore = rows.length > pageSize;
  const page = hasMore ? rows.slice(0, pageSize) : rows;
  const nextCursor = hasMore ? page[page.length - 1].id : null;

  res.json({
    messages: page,
    has_more: hasMore,
    next_cursor: nextCursor,
  });
});

router.get("/agent/suggestions", requireAuth, async (req: Request, res: Response) => {
  const userProfile = req.userProfile;

  const suggestions: string[] = [];

  if (!userProfile) {
    res.json({ suggestions });
    return;
  }

  const domain = userProfile.active_domain;

  if (domain === "health" || domain === "productivity") {
    suggestions.push("How did I sleep this week?");
  }
  if (domain === "health") {
    suggestions.push("Set a daily step goal");
  }
  if (domain === "finance") {
    suggestions.push("Where is my money going?");
    suggestions.push("Find forgotten subscriptions");
  }
  if (domain === "productivity") {
    suggestions.push("Set up a morning briefing at 7am");
  }

  res.json({ suggestions });
});

router.get("/agent/memory", requireAuth, async (req: Request, res: Response) => {
  const userId = req.userId!;
  const docs = await AiMemory.find({ user_id: userId })
    .sort({ importance: -1, created_at: -1 })
    .lean();

  res.json({ memories: docs });
});

router.delete(
  "/agent/memory/:id",
  requireAuth,
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { id } = req.params;

    const doc = await AiMemory.findOneAndDelete({ _id: id, user_id: userId });
    if (!doc) {
      res.status(404).json({
        error: "Memory not found",
        code: "NOT_FOUND",
      });
      return;
    }

    res.json({ success: true });
  },
);

export const agentRouter = router;

