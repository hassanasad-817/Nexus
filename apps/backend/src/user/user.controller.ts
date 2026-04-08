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
  active_domains: z.array(z.enum(["health", "finance", "productivity", "news"])).min(1, "At least one domain is required"),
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

    // Parse active_domain (comma-separated string) into active_domains array
    const activeDomains = row.active_domain
      ? row.active_domain.split(",").map((d: string) => d.trim()).filter((d: string) => d.length > 0)
      : [];

    const profile = {
      ...row,
      active_domains: activeDomains,
      active_domain: activeDomains[0] ?? null, // Keep for backward compatibility
    };

    res.json({ profile });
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
    const { active_domains } = parsed.data;

    // Store as comma-separated string for backward compatibility; return as array in GET
    const domainsStr = active_domains.join(",");
    await pg.query(
      `UPDATE users SET active_domain = $2, updated_at = NOW() WHERE id = $1`,
      [userId, domainsStr],
    );

    await bustContextCache(userId);
    res.json({ success: true, active_domains });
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

/** Delete user account and all associated data. Requires password confirmation. */
router.delete(
  "/user/account",
  requireAuth,
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const { password } = req.body as { password?: string };

    if (!password || typeof password !== "string" || password.length === 0) {
      res.status(400).json({
        error: "password is required",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    try {
      // Verify password before deletion
      const userRes = await pg.query(
        "SELECT password_hash FROM users WHERE id = $1",
        [userId],
      );
      if (!userRes.rows[0]) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const bcrypt = (await import("bcryptjs")).default;
      const isValid = await bcrypt.compare(
        password,
        userRes.rows[0].password_hash,
      );
      if (!isValid) {
        res.status(401).json({
          error: "Invalid password",
          code: "INVALID_PASSWORD",
        });
        return;
      }

      // Begin transaction for atomic deletion
      const client = await pg.connect();
      try {
        await client.query("BEGIN");

        // Delete all user data in FK dependency order
        await client.query(
          "DELETE FROM notification_log WHERE user_id = $1",
          [userId],
        );
        await client.query("DELETE FROM automations WHERE user_id = $1", [userId]);
        await client.query("DELETE FROM goals WHERE user_id = $1", [userId]);
        await client.query(
          "DELETE FROM spending_records WHERE user_id = $1",
          [userId],
        );
        await client.query(
          "DELETE FROM activity_sessions WHERE user_id = $1",
          [userId],
        );
        await client.query("DELETE FROM location_visits WHERE user_id = $1", [
          userId,
        ]);
        await client.query("DELETE FROM screen_time_daily WHERE user_id = $1", [
          userId,
        ]);
        await client.query(
          "DELETE FROM app_usage_sessions WHERE user_id = $1",
          [userId],
        );
        await client.query(
          "DELETE FROM conversation_history WHERE user_id = $1",
          [userId],
        );
        await client.query("DELETE FROM user_daily_stats WHERE user_id = $1", [
          userId,
        ]);
        await client.query("DELETE FROM user_weekly_stats WHERE user_id = $1", [
          userId,
        ]);
        await client.query("DELETE FROM device_tokens WHERE user_id = $1", [
          userId,
        ]);
        await client.query("DELETE FROM users WHERE id = $1", [userId]);

        await client.query("COMMIT");

        // Also delete MongoDB records if available
        try {
          const { AiMemory } = await import("../config/models.js");
          await AiMemory.deleteMany({ user_id: userId });
        } catch {
          // MongoDB may not be available; continue without deleting
        }

        res.json({ success: true });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Account deletion failed";
      res.status(500).json({
        error: message,
        code: "DELETION_FAILED",
      });
    }
  },
);

/** Export all user data as JSON. */
router.get("/user/export", requireAuth, async (req: Request, res: Response) => {
  const userId = req.userId!;

  try {
    const data: Record<string, any> = {};

    // Fetch all user data
    const userRes = await pg.query(
      `SELECT id, email, name, timezone, locale, subscription_tier, 
              active_domain, notification_prefs, height_cm, weight_kg, created_at, updated_at
       FROM users WHERE id = $1`,
      [userId],
    );
    data.users = userRes.rows;

    const goalsRes = await pg.query(
      "SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at",
      [userId],
    );
    data.goals = goalsRes.rows;

    const automationsRes = await pg.query(
      "SELECT * FROM automations WHERE user_id = $1 ORDER BY created_at",
      [userId],
    );
    data.automations = automationsRes.rows;

    const notificationsRes = await pg.query(
      "SELECT * FROM notification_log WHERE user_id = $1 ORDER BY created_at DESC",
      [userId],
    );
    data.notification_log = notificationsRes.rows;

    const spendingRes = await pg.query(
      "SELECT * FROM spending_records WHERE user_id = $1 ORDER BY recorded_at DESC",
      [userId],
    );
    data.spending_records = spendingRes.rows;

    const activityRes = await pg.query(
      "SELECT * FROM activity_sessions WHERE user_id = $1 ORDER BY started_at DESC",
      [userId],
    );
    data.activity_sessions = activityRes.rows;

    const locationsRes = await pg.query(
      "SELECT * FROM location_visits WHERE user_id = $1 ORDER BY started_at DESC",
      [userId],
    );
    data.location_visits = locationsRes.rows;

    const screenTimeRes = await pg.query(
      "SELECT * FROM screen_time_daily WHERE user_id = $1 ORDER BY stat_date DESC",
      [userId],
    );
    data.screen_time_daily = screenTimeRes.rows;

    const appUsageRes = await pg.query(
      "SELECT * FROM app_usage_sessions WHERE user_id = $1 ORDER BY started_at DESC",
      [userId],
    );
    data.app_usage_sessions = appUsageRes.rows;

    const historyRes = await pg.query(
      "SELECT * FROM conversation_history WHERE user_id = $1 ORDER BY created_at DESC",
      [userId],
    );
    data.conversation_history = historyRes.rows;

    const statsRes = await pg.query(
      "SELECT * FROM user_daily_stats WHERE user_id = $1 ORDER BY stat_date DESC",
      [userId],
    );
    data.user_daily_stats = statsRes.rows;

    const weeklyRes = await pg.query(
      "SELECT * FROM user_weekly_stats WHERE user_id = $1 ORDER BY week_start_date DESC",
      [userId],
    );
    data.user_weekly_stats = weeklyRes.rows;

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="nexus-export-${userId.substring(0, 8)}.json"`,
    );
    res.setHeader("Content-Type", "application/json");
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    res.status(500).json({ error: message, code: "EXPORT_FAILED" });
  }
});

export const userRouter = router;

