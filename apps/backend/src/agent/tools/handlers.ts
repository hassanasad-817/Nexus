import { pg } from "../../config/db.js";
import { AiMemory } from "../../config/models.js";
import { parseCron } from "./utils.js";
import { addToQueue, cancelJob } from "../scheduler.js";
import { bustContextCache } from "../context-assembler.js";

type ToolResult = { success: true; [k: string]: any } | { error: string };

export async function create_automation(input: any, userId: string): Promise<ToolResult> {
  const { name, schedule, action_type, notification_title, notification_body } = input ?? {};
  if (!name || !schedule || !action_type || !notification_title || !notification_body) {
    return { error: "Missing required fields for create_automation" };
  }
  const parsed = parseCron(schedule);
  if (!parsed.valid) return { error: `Invalid cron schedule: ${parsed.reason ?? "unknown"}` };

  const res = await pg.query(
    `
    INSERT INTO automations (user_id, type, name, config, schedule, action, is_active)
    VALUES ($1, 'scheduled', $2, $3::jsonb, $4, $5, true)
    RETURNING id, schedule
    `,
    [
      userId,
      name,
      JSON.stringify({ action_type, notification_title, notification_body }),
      schedule,
      action_type,
    ],
  );
  const row = res.rows[0];
  await addToQueue({ automationId: row.id, userId, schedule, action: action_type });
  await bustContextCache(userId);
  return { success: true, automation_id: row.id, schedule, schedule_human: parsed.humanReadable ?? null };
}

export async function update_automation(input: any, userId: string): Promise<ToolResult> {
  const { automation_id, schedule, notification_title, notification_body, is_active } = input ?? {};
  if (!automation_id) return { error: "automation_id is required" };

  const existingRes = await pg.query(
    `SELECT id, config, schedule, is_active, action FROM automations WHERE id = $1 AND user_id = $2`,
    [automation_id, userId],
  );
  const existing = existingRes.rows[0];
  if (!existing) return { error: "Automation not found or not owned by user" };

  let newSchedule: string = existing.schedule;
  if (schedule) {
    const parsed = parseCron(schedule);
    if (!parsed.valid) return { error: `Invalid cron schedule: ${parsed.reason ?? "unknown"}` };
    newSchedule = schedule;
  }

  const currentConfig = (existing.config ?? {}) as any;
  const newConfig = {
    ...currentConfig,
    ...(notification_title ? { notification_title } : {}),
    ...(notification_body ? { notification_body } : {}),
  };

  const active = typeof is_active === "boolean" ? is_active : existing.is_active ?? true;

  await pg.query(
    `
    UPDATE automations
    SET config = $3::jsonb,
        schedule = $4,
        is_active = $5,
        updated_at = NOW()
    WHERE id = $1 AND user_id = $2
    `,
    [automation_id, userId, JSON.stringify(newConfig), newSchedule, active],
  );

  await cancelJob(automation_id);
  if (active) {
    await addToQueue({ automationId: automation_id, userId, schedule: newSchedule, action: existing.action });
  }
  await bustContextCache(userId);
  return { success: true };
}

export async function delete_automation(input: any, userId: string): Promise<ToolResult> {
  const { automation_id } = input ?? {};
  if (!automation_id) return { error: "automation_id is required" };
  await cancelJob(automation_id);
  const res = await pg.query(
    `DELETE FROM automations WHERE id = $1 AND user_id = $2 RETURNING id`,
    [automation_id, userId],
  );
  if (!res.rows[0]) return { error: "Automation not found or not owned by user" };
  await bustContextCache(userId);
  return { success: true };
}

export async function send_notification_now(input: any, userId: string): Promise<ToolResult> {
  const { title, body, category } = input ?? {};
  if (!title || !body || !category) return { error: "title, body, and category are required" };
  await pg.query(
    `
    INSERT INTO notification_log (user_id, type, title, body, created_at)
    VALUES ($1, $2, $3, $4, NOW())
    `,
    [userId, category, title, body],
  );
  await bustContextCache(userId);
  return { success: true };
}

export async function query_health(input: any, userId: string): Promise<ToolResult> {
  const metric = input?.metric as string | undefined;
  const days = Number.isInteger(input?.days) ? input.days : 7;
  if (!metric) return { error: "metric is required" };

  if (metric === "screen_time") {
    const res = await pg.query(
      `
      SELECT stat_date AS day, total_screen_minutes
      FROM screen_time_daily
      WHERE user_id = $1 AND stat_date >= CURRENT_DATE - $2::int
      ORDER BY day ASC
      `,
      [userId, days],
    );
    const daily = res.rows;
    const avg = daily.length ? daily.reduce((s, r) => s + Number(r.total_screen_minutes ?? 0), 0) / daily.length : 0;
    return { success: true, metric, days, average_minutes: avg, daily };
  }

  return { error: `Unsupported health metric: ${metric}` };
}

export async function query_finance(input: any, userId: string): Promise<ToolResult> {
  const queryType = input?.query_type as string | undefined;
  if (!queryType) return { error: "query_type is required" };

  if (queryType === "spending_by_category") {
    const res = await pg.query(
      `
      SELECT category, SUM(amount_cents) / 100.0 AS amount
      FROM spending_records
      WHERE user_id = $1 AND recorded_at >= date_trunc('month', CURRENT_DATE)
      GROUP BY category
      ORDER BY amount DESC
      `,
      [userId],
    );
    return { success: true, query_type: queryType, rows: res.rows };
  }

  if (queryType === "subscriptions") {
    const res = await pg.query(
      `
      SELECT merchant, SUM(amount_cents) / 100.0 AS amount, MAX(recorded_at) AS last_charged
      FROM spending_records
      WHERE user_id = $1 AND is_recurring = true
      GROUP BY merchant
      ORDER BY amount DESC
      `,
      [userId],
    );
    return { success: true, query_type: queryType, rows: res.rows };
  }

  if (queryType === "monthly_comparison") {
    const res = await pg.query(
      `
      SELECT
        category,
        SUM(CASE WHEN recorded_at >= date_trunc('month', CURRENT_DATE) THEN amount_cents ELSE 0 END) / 100.0 AS this_month,
        SUM(CASE WHEN recorded_at >= date_trunc('month', CURRENT_DATE - '1 month'::interval)
                  AND recorded_at < date_trunc('month', CURRENT_DATE) THEN amount_cents ELSE 0 END) / 100.0 AS last_month
      FROM spending_records
      WHERE user_id = $1
        AND recorded_at >= date_trunc('month', CURRENT_DATE - '1 month'::interval)
      GROUP BY category
      ORDER BY this_month DESC
      `,
      [userId],
    );
    return { success: true, query_type: queryType, rows: res.rows };
  }

  if (queryType === "goal_progress") {
    const monthsBack = Number.isInteger(input?.months_back) ? input.months_back : 1;
    const res = await pg.query(
      `
      SELECT g.id, g.title, g.target_value, g.unit,
        COALESCE(SUM(CASE WHEN s.recorded_at >= date_trunc('month', CURRENT_DATE - ($2::int || ' month')::interval)
                          THEN -s.amount_cents ELSE 0 END) / 100.0, 0) AS progress_value
      FROM goals g
      LEFT JOIN spending_records s ON s.user_id = g.user_id AND g.domain = 'finance'
      WHERE g.user_id = $1 AND g.domain = 'finance'
      GROUP BY g.id, g.title, g.target_value, g.unit
      ORDER BY g.created_at ASC
      `,
      [userId, monthsBack],
    );
    return { success: true, query_type: queryType, months_back: monthsBack, rows: res.rows };
  }

  return { error: `Unsupported finance query_type: ${queryType}` };
}

export async function query_goals(input: any, userId: string): Promise<ToolResult> {
  const domain = input?.domain as string | undefined;
  if (!domain) return { error: "domain is required" };
  const res = await pg.query(
    `SELECT id, domain, title, target_value, target_unit, deadline, current_value, is_completed FROM goals WHERE user_id = $1 AND domain = $2 ORDER BY created_at ASC`,
    [userId, domain],
  );
  return { success: true, domain, goals: res.rows };
}

export async function update_goal(input: any, userId: string): Promise<ToolResult> {
  const { domain, title, target_value, target_unit, deadline } = input ?? {};
  if (!domain || !title) return { error: "domain and title are required" };

  const existingRes = await pg.query(
    `SELECT id FROM goals WHERE user_id = $1 AND domain = $2 AND title = $3`,
    [userId, domain, title],
  );
  const existing = existingRes.rows[0];
  if (existing) {
    await pg.query(
      `
      UPDATE goals
      SET target_value = COALESCE($3, target_value),
          target_unit = COALESCE($4, target_unit),
          deadline = COALESCE($5::date, deadline),
          updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      `,
      [existing.id, userId, target_value ?? null, target_unit ?? null, deadline ?? null],
    );
    await bustContextCache(userId);
    return { success: true, goal_id: existing.id, updated: true };
  }

  const ins = await pg.query(
    `
    INSERT INTO goals (user_id, domain, title, target_value, current_value, target_unit, deadline, is_completed)
    VALUES ($1, $2, $3, $4, 0, $5, $6::date, false)
    RETURNING id
    `,
    [userId, domain, title, target_value ?? null, target_unit ?? null, deadline ?? null],
  );
  await bustContextCache(userId);
  return { success: true, goal_id: ins.rows[0].id, created: true };
}

export async function update_memory(input: any, userId: string): Promise<ToolResult> {
  const { type, content, importance, expires_in_days } = input ?? {};
  if (!type || !content || typeof importance !== "number") return { error: "type, content, and importance are required" };

  const now = new Date();
  let expiresAt: Date | null = null;
  if (Number.isInteger(expires_in_days) && expires_in_days > 0) {
    expiresAt = new Date(now.getTime() + expires_in_days * 24 * 60 * 60 * 1000);
  }

  const memory = await AiMemory.create({
    user_id: userId,
    type,
    source: "system",
    key: null,
    content,
    importance,
    expires_at: expiresAt,
    metadata: null,
  });
  await bustContextCache(userId);
  return { success: true, memory_id: memory.id };
}

export async function delete_memory(input: any, userId: string): Promise<ToolResult> {
  const { memory_id } = input ?? {};
  if (!memory_id) return { error: "memory_id is required" };
  const doc = await AiMemory.findOneAndDelete({ _id: memory_id, user_id: userId });
  if (!doc) return { error: "Memory not found or not owned by user" };
  await bustContextCache(userId);
  return { success: true };
}

