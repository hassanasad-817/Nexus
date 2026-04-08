import { Router, Request, Response } from "express";
import { pg, redis } from "../config/db.js";
import { generateGeminiText } from "../lib/gemini.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

async function getUserDailyBudget(userId: string): Promise<number> {
  const res = await pg.query(
    `SELECT target_value FROM goals
     WHERE user_id = $1
       AND domain = 'finance'
       AND LOWER(unit) IN ('usd', 'pkr', 'gbp', 'eur', 'monthly_budget')
       AND is_completed = false
     ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  const monthlyBudget = Number(res.rows[0]?.target_value ?? 0);
  return monthlyBudget > 0 ? monthlyBudget / 30 : 100; // fallback to 100/day
}

function computeHealthScore(sleepMinutes: number, steps: number): number {
  const sleepTarget = 8 * 60;
  const sleepRatio = Math.min(sleepMinutes / sleepTarget, 1);
  const stepTarget = 8000;
  const stepRatio = Math.min(steps / stepTarget, 1);
  return Math.round((sleepRatio * 0.6 + stepRatio * 0.4) * 100);
}

function computeFinanceScore(spent: number, budget: number): number {
  if (budget <= 0) return 50;
  const ratio = spent / budget;
  if (ratio <= 1) return Math.round((1 - (1 - ratio)) * 100);
  const over = Math.min(ratio - 1, 1);
  return Math.round((1 - over) * 100);
}

function computeProductivityScore(
  deepWorkMinutes: number,
  deepWorkTarget: number,
  screenMinutes: number,
): number {
  const deepRatio = deepWorkTarget > 0 ? Math.min(deepWorkMinutes / deepWorkTarget, 1) : 0.5;
  const screenPenalty = Math.min(screenMinutes / (5 * 60), 1);
  return Math.round((deepRatio * 0.7 + (1 - screenPenalty) * 0.3) * 100);
}

router.get(
  "/dashboard/today",
  requireAuth,
  async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "public, max-age=60");
    const userId = req.userId!;
    const [
      profileResult,
      todayStats,
      lastSuggestion,
      automationsCountRes,
      notificationLogRes,
      automationsListRes,
    ] = await Promise.all([
      pg.query(
        `
      SELECT name, active_domain
      FROM users
      WHERE id = $1
      `,
        [userId],
      ),
      pg.query(
        `
      SELECT
        (stats->>'sleep_minutes')::int AS sleep_minutes,
        (stats->>'step_count')::int AS step_count,
        (stats->>'spending_total')::numeric AS spending_total,
        (stats->>'deep_work_minutes')::int AS deep_work_minutes,
        (stats->>'screen_time_minutes')::int AS screen_time_minutes
      FROM user_daily_stats
      WHERE user_id = $1 AND stat_date = CURRENT_DATE
      `,
        [userId],
      ),
      pg.query(
        `
      SELECT COALESCE(
        payload->>'content',
        payload->>'text',
        payload->>'suggestion',
        payload->>'message'
      ) AS content
      FROM ios_screen_events
      WHERE user_id = $1 AND event_type = 'agent_suggestion'
      ORDER BY recorded_at DESC
      LIMIT 1
      `,
        [userId],
      ),
      pg.query(
        `
      SELECT COUNT(*) AS pending
      FROM automations
      WHERE user_id = $1 AND is_active = true
      `,
        [userId],
      ),
      pg.query(
        `
      SELECT id, title, body, created_at AS delivered_at
      FROM notification_log
      WHERE user_id = $1
        AND created_at >= CURRENT_DATE
        AND created_at < CURRENT_DATE + INTERVAL '1 day'
      ORDER BY created_at DESC
      LIMIT 20
      `,
        [userId],
      ),
      pg.query(
        `
      SELECT id, name, type, schedule, action, is_active,
             last_run_at, last_status AS last_run_status
      FROM automations
      WHERE user_id = $1
        AND is_active = true
      ORDER BY created_at DESC
      LIMIT 10
      `,
        [userId],
      ),
    ]);

    const profile = profileResult.rows[0];
    const name = profile?.name ?? "there";

    const row = todayStats.rows[0] ?? {};
    const sleepMinutes = row.sleep_minutes ?? 0;
    const steps = row.step_count ?? 0;
    const spending = Number(row.spending_total ?? 0);
    const deepWork = row.deep_work_minutes ?? 0;
    const screenTime = row.screen_time_minutes ?? 0;

    const healthScore = computeHealthScore(sleepMinutes, steps);
    const dailyBudget = await getUserDailyBudget(userId);
    const financeScore = computeFinanceScore(spending, dailyBudget);
    const productivityScore = computeProductivityScore(deepWork, 120, screenTime);

    const lifeScore = Math.round(
      healthScore * 0.4 + financeScore * 0.2 + productivityScore * 0.4,
    );

    const aiSuggestion =
      lastSuggestion.rows[0]?.content ??
      "Ask me how your week is going across health, finances, and focus.";

    const pendingAutomationsToday = Number(
      automationsCountRes.rows[0]?.pending ?? 0,
    );

    const automations = automationsListRes.rows.map((r: any) => {
      const status = r.last_run_status as string | null;
      const last_run_status =
        status === "success" || status === "failed" || status === "skipped"
          ? status
          : null;
      return {
        id: r.id,
        name: r.name,
        type: r.type,
        schedule: r.schedule ?? null,
        action: r.action ?? null,
        is_active: r.is_active,
        last_run_at: r.last_run_at,
        last_run_status,
        action_type: r.action ?? "",
        schedule_human: null,
      };
    });

    const notification_log = notificationLogRes.rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      body: r.body ?? null,
      delivered_at:
        r.delivered_at instanceof Date
          ? r.delivered_at.toISOString()
          : String(r.delivered_at),
    }));

    res.json({
      greeting: `Good morning, ${name}`,
      life_score: lifeScore,
      domains: {
        health: {
          sleep_minutes: sleepMinutes,
          steps,
          score: healthScore,
        },
        finance: {
          spending_today: spending,
          score: financeScore,
        },
        productivity: {
          deep_work_minutes: deepWork,
          screen_time_minutes: screenTime,
          score: productivityScore,
        },
      },
      ai_suggestion: aiSuggestion,
      pending_automations_today: pendingAutomationsToday,
      automations,
      notification_log,
    });
  },
);

router.get(
  "/dashboard/life-score",
  requireAuth,
  async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "public, max-age=300");
    const userId = req.userId!;

    const [
      todayRes,
      dailyStatsRes,
      weeklyStatsRes,
      screenTimeRes,
      financeCatsRes,
      goalsRes,
    ] = await Promise.all([
      pg.query(
        `
        SELECT
          (stats->>'sleep_minutes')::int AS sleep_minutes,
          (stats->>'step_count')::int AS step_count,
          (stats->>'spending_total')::numeric AS spending_total,
          (stats->>'deep_work_minutes')::int AS deep_work_minutes,
          (stats->>'screen_time_minutes')::int AS screen_time_minutes
        FROM user_daily_stats
        WHERE user_id = $1 AND stat_date = CURRENT_DATE
        `,
        [userId],
      ),
      pg.query(
        `
        SELECT *
        FROM user_daily_stats
        WHERE user_id = $1
          AND stat_date >= CURRENT_DATE - INTERVAL '30 days'
        ORDER BY stat_date ASC
        `,
        [userId],
      ),
      pg.query(
        `
        SELECT *
        FROM mv_weekly_stats
        WHERE user_id = $1
          AND week_start = DATE_TRUNC('week', CURRENT_DATE)::DATE
        `,
        [userId],
      ),
      pg.query(
        `
        SELECT *
        FROM screen_time_daily
        WHERE user_id = $1
          AND stat_date >= CURRENT_DATE - INTERVAL '14 days'
        ORDER BY stat_date ASC
        `,
        [userId],
      ),
      pg.query(
        `
        SELECT
          category,
          (SUM(ABS(amount_cents))::numeric / 100) AS total,
          NULL::text AS currency
        FROM spending_records
        WHERE user_id = $1
          AND recorded_at >= DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY category
        ORDER BY total DESC
        `,
        [userId],
      ),
      pg.query(
        `
        SELECT *
        FROM goals
        WHERE user_id = $1
          AND is_completed = false
        ORDER BY created_at DESC
        `,
        [userId],
      ),
    ]);

    const today = todayRes.rows[0] ?? {};
    const sleepMinutes = today.sleep_minutes ?? 0;
    const steps = today.step_count ?? 0;
    const spending = Number(today.spending_total ?? 0);
    const deepWork = today.deep_work_minutes ?? 0;
    const screenTime = today.screen_time_minutes ?? 0;

    const healthScore = computeHealthScore(sleepMinutes, steps);
    const dailyBudget = await getUserDailyBudget(userId);
    const financeScore = computeFinanceScore(spending, dailyBudget);
    const productivityScore = computeProductivityScore(deepWork, 120, screenTime);

    const total = Math.round(
      healthScore * 0.4 + financeScore * 0.2 + productivityScore * 0.4,
    );

    res.json({
      life_score: total,
      domain_scores: {
        health: healthScore,
        finance: financeScore,
        productivity: productivityScore,
      },
      daily_stats: dailyStatsRes.rows,
      weekly_stats: weeklyStatsRes.rows[0] ?? null,
      screen_time: screenTimeRes.rows,
      finance_categories: financeCatsRes.rows,
      goals: goalsRes.rows,
    });
  },
);

router.get(
  "/dashboard/weekly-review",
  requireAuth,
  async (req: Request, res: Response) => {
    const userId = req.userId!;
    const weekStartResult = await pg.query(
      `SELECT DATE_TRUNC('week', CURRENT_DATE)::date AS week_start`,
    );
    const weekStart = weekStartResult.rows[0].week_start as string;

    const cacheKey = `weekly_review:${userId}:${weekStart}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      res.json({ week_start: weekStart, review: cached, cached: true });
      return;
    }

    const stats = await pg.query(
      `
      SELECT user_id, week_start, sleep_minutes, screen_minutes, corr_sleep_screen
      FROM mv_weekly_stats
      WHERE user_id = $1 AND week_start = $2::date
      `,
      [userId, weekStart],
    );

    const row = stats.rows[0];
    if (!row) {
      res.json({
        week_start: weekStart,
        review: "Not enough data to generate a weekly review yet.",
        cached: false,
      });
      return;
    }

    const prompt = `
You are an assistant writing a weekly life review for a user.

Use the following statistics:
- Average sleep minutes this week: ${row.sleep_minutes}
- Average screen minutes this week: ${row.screen_minutes}
- Correlation between sleep and screen time (r): ${row.corr_sleep_screen}

Write exactly 3 short paragraphs of plain English:
1) Health and energy
2) Focus and screen time
3) Concrete suggestions for next week
`;

    let review: string;
    try {
      review = await generateGeminiText({
        system: "You write concise, encouraging weekly reviews.",
        user: prompt,
        maxOutputTokens: 800,
      });
    } catch {
      review = "This week summary is unavailable due to a parsing issue.";
    }
    if (!review) {
      review = "This week summary is unavailable due to a parsing issue.";
    }

    await redis.set(cacheKey, review, "EX", 60 * 60 * 24);

    res.json({
      week_start: weekStart,
      review,
      cached: false,
    });
  },
);

export const dashboardRouter = router;

