import { Router, Request, Response } from "express";
import { z } from "zod";
import { pg } from "../config/db.js";
import { generateGeminiText } from "../lib/gemini.js";
import { requireAuth } from "../middleware/auth.js";
import { bustContextCache } from "../agent/context-assembler.js";

const router = Router();

function stripMarkdownJsonFence(s: string): string {
  const t = s.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(t);
  if (fenced?.[1]) return fenced[1].trim();
  return t;
}

const profilePatchSchema = z.object({
  name: z.string().min(1).optional(),
  timezone: z.string().min(1).optional(),
  notification_prefs: z.record(z.any()).optional(),
  height_cm: z.number().min(30).max(300).optional(),
  weight_kg: z.number().min(5).max(500).optional(),
});

const domainsPatchSchema = z.object({
  active_domain: z.enum(["health", "finance", "productivity", "news"]),
});

const goalSchema = z.object({
  domain: z.enum(["health", "finance", "productivity"]),
  title: z.string().min(1),
  target_value: z.number().optional(),
  target_unit: z.string().optional(),
  deadline: z.string().optional(),
});

const deviceTokenSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(["android", "ios"]),
});

const permissionsPatchSchema = z.object({
  permissions: z.record(z.any()),
});

router.get(
  "/user/profile",
  requireAuth,
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await pg.query(
      `
      SELECT id, email, name, timezone, locale, subscription_tier,
             active_domain, notification_prefs,
             height_cm, weight_kg,
             CASE
               WHEN date_of_birth IS NULL THEN NULL
               ELSE EXTRACT(YEAR FROM AGE(CURRENT_DATE, date_of_birth))::INTEGER
             END AS age
      FROM users
      WHERE id = $1
      `,
      [userId],
    );
    const row = result.rows[0];
    if (!row) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ profile: row });
  },
);

router.patch(
  "/user/profile",
  requireAuth,
  async (req: Request, res: Response) => {
    const parsed = profilePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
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
    const userId = req.userId!;
    const { name, timezone, notification_prefs, height_cm, weight_kg } =
      parsed.data;

    await pg.query(
      `
      UPDATE users
      SET
        name = COALESCE($2, name),
        timezone = COALESCE($3, timezone),
        notification_prefs = COALESCE($4::jsonb, notification_prefs),
        height_cm = COALESCE($5::numeric, height_cm),
        weight_kg = COALESCE($6::numeric, weight_kg),
        updated_at = NOW()
      WHERE id = $1
      `,
      [
        userId,
        name ?? null,
        timezone ?? null,
        notification_prefs ?? null,
        height_cm ?? null,
        weight_kg ?? null,
      ],
    );

    await bustContextCache(userId);
    res.json({ success: true });
  },
);

router.patch(
  "/user/domains",
  requireAuth,
  async (req: Request, res: Response) => {
    const parsed = domainsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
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
    const userId = req.userId!;
    const { active_domain } = parsed.data;

    await pg.query(
      `UPDATE users SET active_domain = $2, updated_at = NOW() WHERE id = $1`,
      [userId, active_domain],
    );

    await bustContextCache(userId);
    res.json({ success: true });
  },
);

router.post(
  "/user/goals",
  requireAuth,
  async (req: Request, res: Response) => {
    const parsed = goalSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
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

    const userId = req.userId!;
    const { domain, title, target_value, target_unit, deadline } = parsed.data;

    const existing = await pg.query(
      `
      SELECT id
      FROM goals
      WHERE user_id = $1 AND domain = $2 AND LOWER(TRIM(title)) = LOWER(TRIM($3))
      LIMIT 1
      `,
      [userId, domain, title],
    );

    if (existing.rows[0]) {
      const goalId = existing.rows[0].id;
      await pg.query(
        `
        UPDATE goals
        SET
          target_value = COALESCE($3, target_value),
          unit = COALESCE($4, unit),
          deadline = COALESCE($5::date, deadline),
          updated_at = NOW()
        WHERE id = $1 AND user_id = $2
        `,
        [goalId, userId, target_value ?? null, target_unit ?? null, deadline ?? null],
      );
      res.json({ success: true, goal_id: goalId, upserted: "updated" });
      return;
    }

    const inserted = await pg.query(
      `
      INSERT INTO goals (user_id, domain, title, target_value, current_value, unit, deadline)
      VALUES ($1, $2, $3, COALESCE($4, 0), 0, $5, COALESCE($6::date, NULL))
      RETURNING id
      `,
      [userId, domain, title, target_value ?? null, target_unit ?? null, deadline ?? null],
    );

    res.json({ success: true, goal_id: inserted.rows[0].id, upserted: "inserted" });
  },
);

router.post(
  "/user/device-token",
  requireAuth,
  async (req: Request, res: Response) => {
    const parsed = deviceTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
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

    const userId = req.userId!;
    const { token, platform } = parsed.data;

    await pg.query(
      `
      INSERT INTO device_tokens (user_id, token, platform)
      VALUES ($1, $2, $3)
      ON CONFLICT (token) DO UPDATE
      SET user_id = EXCLUDED.user_id
      `,
      [userId, token, platform],
    );

    res.json({ success: true });
  },
);

router.get(
  "/user/permissions",
  requireAuth,
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await pg.query(
      `SELECT permissions FROM users WHERE id = $1`,
      [userId],
    );
    const row = result.rows[0];
    res.json({ permissions: row?.permissions ?? {} });
  },
);

router.patch(
  "/user/permissions",
  requireAuth,
  async (req: Request, res: Response) => {
    const parsed = permissionsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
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

    const userId = req.userId!;
    const { permissions } = parsed.data;

    await pg.query(
      `
      UPDATE users
      SET permissions = $2::jsonb, updated_at = NOW()
      WHERE id = $1
      `,
      [userId, permissions],
    );

    res.json({ success: true });
  },
);

router.post(
  "/user/finance/upload",
  requireAuth,
  async (req: Request, res: Response) => {
    const contentType = req.headers["content-type"] ?? "";
    const userId = req.userId!;

    const body = req.body as Buffer | string | undefined;
    if (!body) {
      res.status(400).json({ error: "Missing file body" });
      return;
    }

    const text =
      typeof body === "string" ? body : body.toString("utf-8");

    const prompt = `
You are a parser for financial statements (CSV or text extracted from PDF).

Given the following content, extract a list of spending records with:
date (YYYY-MM-DD), amount_cents (integer, positive for debits), category, merchant (optional).
Return strict JSON: { "records": [ { "date": "...", "amount_cents": 1234, "category": "...", "merchant": "..." }, ... ], "summary": "..." }

Content:
${text.slice(0, 20000)}
`;

    let rawJson: string;
    try {
      rawJson = await generateGeminiText({
        system: "You output only strict JSON.",
        user: prompt,
        maxOutputTokens: 1024,
      });
    } catch {
      res.status(500).json({ error: "Failed to parse statement" });
      return;
    }

    if (!rawJson) {
      res.status(500).json({ error: "Failed to parse statement" });
      return;
    }

    let parsedJson: any;
    try {
      parsedJson = JSON.parse(stripMarkdownJsonFence(rawJson));
    } catch {
      res.status(500).json({ error: "Parser returned invalid JSON" });
      return;
    }

    const records = Array.isArray(parsedJson.records)
      ? parsedJson.records
      : [];

    for (const r of records) {
      try {
        await pg.query(
          `
          INSERT INTO spending_records (user_id, amount_cents, category, merchant, recorded_at)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (id) DO NOTHING
          `,
          [
            userId,
            r.amount_cents,
            r.category,
            r.merchant ?? null,
            r.date,
          ],
        );
      } catch {
        // ignore individual row failure
      }
    }

    res.json({
      success: true,
      imported: records.length,
      summary: parsedJson.summary ?? null,
      content_type: contentType,
    });
  },
);

export const userRouter = router;

