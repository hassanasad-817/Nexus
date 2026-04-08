import { Worker, type Job } from "bullmq";
import { redis, pg } from "../config/db.js";

const QUEUE_NAME = "automation-jobs";

interface AutomationJobData {
  automationId: string;
  userId: string;
  action: string; // e.g. "health_digest", "finance_digest", "goal_check", etc.
}

export function startWorker() {
  const worker = new Worker<AutomationJobData>(
    QUEUE_NAME,
    async (job: Job<AutomationJobData>) => {
      const { automationId, userId, action } = job.data;
      console.log(
        `[worker] executing automation ${automationId} for user ${userId} (action: ${action})`,
      );

      try {
        // 1. Fetch automation config from DB for notification title/body
        const autoRes = await pg.query(
          `SELECT config FROM automations WHERE id = $1 AND user_id = $2`,
          [automationId, userId],
        );
        const config = (autoRes.rows[0]?.config ?? {}) as Record<string, string>;
        let title = config.notification_title ?? "Nexus";
        let body = config.notification_body ?? "Your automation was executed.";

        // 2. For dynamic action types, enrich the body with live data
        if (action === "health_digest") {
          body = await buildHealthDigest(userId, body);
        } else if (action === "finance_digest") {
          body = await buildFinanceDigest(userId, body);
        } else if (action === "news_digest") {
          body = await buildNewsDigest(userId, body);
        } else if (action === "goal_check") {
          body = await buildGoalCheck(userId, body);
        }

        // 3. Send push notification via Expo Push API
        await sendPushNotification(userId, title, body);

        // 4. Log to notification_log (uses columns added in migration 006)
        await pg.query(
          `INSERT INTO notification_log
             (user_id, automation_id, type, title, body, status)
           VALUES ($1, $2, 'automation', $3, $4, 'delivered')`,
          [userId, automationId, title, body],
        );

        // 5. Update automation last_run info
        await pg.query(
          `UPDATE automations
           SET last_run_at = NOW(), last_status = 'success'
           WHERE id = $1`,
          [automationId],
        );
      } catch (err) {
        console.error(`[worker] automation ${automationId} failed:`, err);

        // Mark automation as failed (best-effort — don't let this throw)
        await pg
          .query(
            `UPDATE automations
             SET last_run_at = NOW(), last_status = 'failed'
             WHERE id = $1`,
            [automationId],
          )
          .catch(() => {});

        throw err; // BullMQ will retry based on job options
      }
    },
    {
      connection: redis as any,
      concurrency: 10,
    },
  );

  worker.on("completed", (job) => {
    console.log(`[worker] job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[worker] job ${job?.id} failed:`, err.message);
  });

  return worker;
}

// ── Content builders ──────────────────────────────────────────────────

async function buildHealthDigest(
  userId: string,
  fallback: string,
): Promise<string> {
  const result = await pg.query(
    `SELECT
       (stats->>'sleep_minutes')::int    AS sleep_minutes,
       (stats->>'step_count')::int       AS step_count,
       (stats->>'workout_minutes')::int  AS workout_minutes
     FROM user_daily_stats
     WHERE user_id = $1 AND stat_date = CURRENT_DATE - INTERVAL '1 day'`,
    [userId],
  );
  if (!result.rows.length) return fallback;
  const { sleep_minutes, step_count, workout_minutes } = result.rows[0];
  const sleepHrs = Math.round(((sleep_minutes || 0) / 60) * 10) / 10;
  return `Sleep: ${sleepHrs}h · Steps: ${(step_count || 0).toLocaleString()} · Workout: ${workout_minutes || 0}min`;
}

async function buildFinanceDigest(
  userId: string,
  fallback: string,
): Promise<string> {
  const result = await pg.query(
    `SELECT (SUM(ABS(amount_cents))::numeric / 100) AS total
     FROM spending_records
     WHERE user_id = $1
       AND recorded_at >= CURRENT_DATE
       AND recorded_at <  CURRENT_DATE + INTERVAL '1 day'`,
    [userId],
  );
  const total = Number(result.rows[0]?.total ?? 0);
  if (total === 0) return fallback;

  // Fetch dynamic budget from goals
  const budgetRes = await pg.query(
    `SELECT target_value FROM goals
     WHERE user_id = $1
       AND domain = 'finance'
       AND LOWER(unit) IN ('usd', 'pkr', 'gbp', 'eur', 'monthly_budget')
       AND is_completed = false
     ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  
  const monthlyBudget = Number(budgetRes.rows[0]?.target_value ?? 0);
  if (monthlyBudget > 0) {
    const dailyBudget = monthlyBudget / 30;
    const percent = Math.round((total / dailyBudget) * 100);
    return `You spent $${total.toFixed(2)} today (${percent}% of daily budget).`;
  }

  return `You spent $${total.toFixed(2)} today.`;
}

async function buildNewsDigest(
  _userId: string,
  fallback: string,
): Promise<string> {
  // Placeholder — news pipeline not yet implemented
  return fallback || "Your daily news digest is ready. Open Nexus to read.";
}

async function buildGoalCheck(
  userId: string,
  fallback: string,
): Promise<string> {
  const result = await pg.query(
    `SELECT title, current_value, target_value, unit
     FROM goals
     WHERE user_id = $1 AND is_completed = false
     ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  if (!result.rows.length) return fallback;
  const { title, current_value, target_value, unit } = result.rows[0];
  const pct = target_value
    ? Math.round((current_value / target_value) * 100)
    : 0;
  return `${title}: ${pct}% complete (${current_value} / ${target_value} ${unit || ""})`.trim();
}

// ── Push notification via Expo Push API ──────────────────────────────

async function sendPushNotification(
  userId: string,
  title: string,
  body: string,
): Promise<void> {
  const tokens = await pg.query(
    `SELECT token, platform FROM device_tokens WHERE user_id = $1`,
    [userId],
  );

  if (!tokens.rows.length) {
    console.log(`[worker] no device tokens for user ${userId}, skipping push`);
    return;
  }

  const messages = tokens.rows.map(
    (row: { token: string; platform: string }) => ({
      to: row.token,
      title,
      body,
      sound: "default" as const,
      data: { type: "automation" },
    }),
  );

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    throw new Error(`Expo push failed: ${response.status}`);
  }

  const result = (await response.json()) as { data?: { status: string }[] };
  console.log(
    `[worker] push sent to ${messages.length} device(s):`,
    result.data?.[0]?.status,
  );
}
