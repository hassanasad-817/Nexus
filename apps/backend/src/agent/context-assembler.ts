import { pg, redis } from "../config/db.js";
import { AiMemory } from "../config/models.js";

const CACHE_PREFIX = "ctx:";
const CACHE_TTL_SECONDS = 60;

// -----------------------------------------------------------------------------
// Types for assembled context (match query shapes)
// -----------------------------------------------------------------------------

export interface UserProfileRow {
  id: string;
  name: string;
  date_of_birth: string | null;
  timezone: string;
  locale: string;
  subscription_tier: string;
  active_domain: string;
  notification_prefs: Record<string, unknown>;
}

export interface MemoryRow {
  type: string;
  content: string;
  importance: number;
  source: string;
  created_at: Date;
}

export interface AutomationRow {
  id: string;
  name: string;
  type: string;
  schedule: string | null;
  action: string | null;
  is_active: boolean;
  last_run_at: string | null;
  last_run_status: string | null;
}

export interface GoalRow {
  domain: string;
  title: string;
  target_value: number;
  target_unit: string | null;
  current_value: number;
  deadline: string | null;
  is_completed: boolean;
}

export interface DailyStatsRow {
  stat_date: string;
  sleep_minutes: number | null;
  workout_minutes: number | null;
  deep_work_minutes: number | null;
  screen_time_minutes: number | null;
  step_count: number | null;
  spending_total: number | null;
}

export interface WeeklyStatsRow {
  user_id: string;
  week_start: string;
  sleep_minutes: number | null;
  screen_minutes: number | null;
  corr_sleep_screen: number | null;
}

export interface FinanceSummaryRow {
  category: string;
  total: number;
}

export interface ScreenTimeRow {
  total_screen_minutes: number;
  social_minutes: number | null;
  productivity_minutes: number | null;
  top_app_package: string | null;
  top_app_minutes: number | null;
  unlock_count: number | null;
  stat_date: string;
}

export interface AssembledContext {
  profile: UserProfileRow | null;
  memories: MemoryRow[];
  automations: AutomationRow[];
  goals: GoalRow[];
  dailyStats: DailyStatsRow[];
  weeklyStats: WeeklyStatsRow | null;
  financeSummary: FinanceSummaryRow[];
  screenTime: ScreenTimeRow[];
  systemPrompt: string;
}

export interface ConversationMessageRow {
  role: string;
  content: string;
}

// -----------------------------------------------------------------------------
// Fetch functions (used by assembler; profile needed first for conditionals)
// -----------------------------------------------------------------------------

export async function fetchUserProfile(userId: string): Promise<UserProfileRow | null> {
  const res = await pg.query(
    `SELECT id, name, date_of_birth, timezone, locale, subscription_tier, active_domain, notification_prefs
     FROM users WHERE id = $1`,
    [userId]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    date_of_birth: row.date_of_birth,
    timezone: row.timezone,
    locale: row.locale,
    subscription_tier: row.subscription_tier,
    active_domain: row.active_domain,
    notification_prefs: row.notification_prefs ?? {},
  } as UserProfileRow;
}

export async function fetchMemories(userId: string): Promise<MemoryRow[]> {
  const docs = await AiMemory.find({ user_id: userId })
    .sort({ importance: -1, created_at: -1 })
    .limit(30)
    .select("type content importance source created_at")
    .lean();
  return docs.map((d) => ({
    type: d.type,
    content: d.content,
    importance: d.importance,
    source: d.source,
    created_at: d.created_at,
  }));
}

export async function fetchAutomations(userId: string): Promise<AutomationRow[]> {
  const res = await pg.query(
    `SELECT id, name, type, schedule, action, is_active, last_run_at, last_status AS last_run_status
     FROM automations
     WHERE user_id = $1 AND is_active = true
     ORDER BY created_at DESC`,
    [userId]
  );
  return res.rows as AutomationRow[];
}

export async function fetchGoals(userId: string): Promise<GoalRow[]> {
  const res = await pg.query(
    `SELECT domain, title, target_value, unit AS target_unit, current_value, deadline, is_completed
     FROM goals
     WHERE user_id = $1 AND is_completed = false`,
    [userId]
  );
  return res.rows as GoalRow[];
}

export async function fetchDailyStats(userId: string): Promise<DailyStatsRow[]> {
  const res = await pg.query(
    `SELECT stat_date,
       (stats->>'sleep_minutes')::int AS sleep_minutes,
       (stats->>'workout_minutes')::int AS workout_minutes,
       (stats->>'deep_work_minutes')::int AS deep_work_minutes,
       (stats->>'screen_time_minutes')::int AS screen_time_minutes,
       (stats->>'step_count')::int AS step_count,
       (stats->>'spending_total')::numeric AS spending_total
     FROM user_daily_stats
     WHERE user_id = $1 AND stat_date >= CURRENT_DATE - INTERVAL '7 days'
     ORDER BY stat_date DESC`,
    [userId]
  );
  return res.rows.map((r: Record<string, unknown>) => ({
    stat_date: r.stat_date as string,
    sleep_minutes: r.sleep_minutes as number | null,
    workout_minutes: r.workout_minutes as number | null,
    deep_work_minutes: r.deep_work_minutes as number | null,
    screen_time_minutes: r.screen_time_minutes as number | null,
    step_count: r.step_count as number | null,
    spending_total: r.spending_total as number | null,
  })) as DailyStatsRow[];
}

export async function fetchWeeklyStats(userId: string): Promise<WeeklyStatsRow | null> {
  const res = await pg.query(
    `SELECT user_id, week_start, sleep_minutes, screen_minutes, corr_sleep_screen
     FROM mv_weekly_stats
     WHERE user_id = $1 AND week_start = (DATE_TRUNC('week', CURRENT_DATE)::DATE)`,
    [userId]
  );
  const row = res.rows[0];
  return (row as WeeklyStatsRow) ?? null;
}

export async function fetchFinanceSummary(userId: string): Promise<FinanceSummaryRow[]> {
  const res = await pg.query(
    `SELECT category, SUM(ABS(amount_cents))::bigint AS total
     FROM spending_records
     WHERE user_id = $1 AND recorded_at >= DATE_TRUNC('month', CURRENT_DATE)
     GROUP BY category
     ORDER BY total DESC`,
    [userId]
  );
  return res.rows as FinanceSummaryRow[];
}

export async function fetchScreenTime(userId: string): Promise<ScreenTimeRow[]> {
  const res = await pg.query(
    `SELECT total_minutes AS total_screen_minutes, social_minutes, productivity_minutes,
            top_app_package, top_app_minutes, unlock_count, stat_date
     FROM screen_time_daily
     WHERE user_id = $1 AND stat_date >= CURRENT_DATE - INTERVAL '7 days'
     ORDER BY stat_date DESC`,
    [userId]
  );
  return res.rows as ScreenTimeRow[];
}

/** Never cached. Returns messages in chronological order (oldest first). */
export async function fetchConversationHistory(userId: string): Promise<ConversationMessageRow[]> {
  const res = await pg.query(
    `SELECT role, content FROM conversation_history
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 10`,
    [userId]
  );
  const rows = res.rows as ConversationMessageRow[];
  return rows.reverse();
}

// -----------------------------------------------------------------------------
// Conditional fetch: run e,f,g,h based on active_domain
// -----------------------------------------------------------------------------

function isHealthOrProductivity(activeDomain: string): boolean {
  return activeDomain === "health" || activeDomain === "productivity";
}

function isFinance(activeDomain: string): boolean {
  return activeDomain === "finance";
}

function isProductivity(activeDomain: string): boolean {
  return activeDomain === "productivity";
}

// -----------------------------------------------------------------------------
// Build system prompt from assembled data
// -----------------------------------------------------------------------------

function buildSystemPrompt(ctx: Omit<AssembledContext, "systemPrompt">): string {
  const sections: string[] = [];

  sections.push("## IDENTITY");
  if (ctx.profile) {
    const p = ctx.profile;
    sections.push(`Name: ${p.name}. Timezone: ${p.timezone}. Locale: ${p.locale}. Subscription: ${p.subscription_tier}. Active domain: ${p.active_domain}.`);
    if (p.date_of_birth) sections.push(`Date of birth: ${p.date_of_birth}.`);
    if (Object.keys(p.notification_prefs).length) sections.push(`Notification prefs: ${JSON.stringify(p.notification_prefs)}.`);
  } else {
    sections.push("(No profile loaded)");
  }

  sections.push("\n## USER GOALS");
  if (ctx.goals.length) {
    sections.push(ctx.goals.map((g) => `${g.domain}: ${g.title} — ${g.current_value} / ${g.target_value} ${g.target_unit ?? ""}${g.deadline ? ` (by ${g.deadline})` : ""}`).join("\n"));
  } else {
    sections.push("(No active goals)");
  }

  sections.push("\n## WHAT YOU KNOW ABOUT THIS USER");
  if (ctx.memories.length) {
    sections.push(ctx.memories.map((m) => `[${m.type}] ${m.content}`).join("\n"));
  } else {
    sections.push("(No memories yet)");
  }

  sections.push("\n## ACTIVE AUTOMATIONS");
  if (ctx.automations.length) {
    sections.push(ctx.automations.map((a) => `${a.name} (${a.type})${a.schedule ? ` schedule: ${a.schedule}` : ""}${a.last_run_at ? ` last run: ${a.last_run_at} (${a.last_run_status})` : ""}`).join("\n"));
  } else {
    sections.push("(None)");
  }

  sections.push("\n## ACTIVITY DATA");
  const activityLines: string[] = [];
  if (ctx.dailyStats.length) {
    activityLines.push("Last 7 days daily stats (date, sleep, workout, deep_work, screen_time, steps, spending):");
    ctx.dailyStats.forEach((d) => {
      activityLines.push(
        `  ${d.stat_date}: sleep ${d.sleep_minutes ?? "-"} min, workout ${d.workout_minutes ?? "-"} min, deep_work ${d.deep_work_minutes ?? "-"} min, screen ${d.screen_time_minutes ?? "-"} min, steps ${d.step_count ?? "-"}, spending ${d.spending_total ?? "-"}`
      );
    });
  }
  if (ctx.weeklyStats?.corr_sleep_screen != null && !Number.isNaN(ctx.weeklyStats.corr_sleep_screen)) {
    activityLines.push(`CORRELATION: sleep declines when screen time rises (r = ${ctx.weeklyStats.corr_sleep_screen})`);
  }
  sections.push(activityLines.length ? activityLines.join("\n") : "(No activity data)");

  sections.push("\n## FINANCE DATA");
  if (ctx.financeSummary.length) {
    sections.push(ctx.financeSummary.map((f) => `${f.category}: ${f.total}`).join("\n"));
  } else {
    sections.push("(No spending this month)");
  }

  sections.push("\n## SCREEN TIME DATA");
  if (ctx.screenTime.length) {
    sections.push(
      ctx.screenTime
        .map(
          (s) =>
            `${s.stat_date}: total ${s.total_screen_minutes} min, social ${s.social_minutes ?? "-"}, productivity ${s.productivity_minutes ?? "-"}, top app ${s.top_app_package ?? "-"} (${s.top_app_minutes ?? "-"} min), unlocks ${s.unlock_count ?? "-"}`
        )
        .join("\n")
    );
  } else {
    sections.push("(No screen time data)");
  }

  sections.push("\n## INSTRUCTIONS");
  sections.push(
    "Always use tool calls to act; do not describe actions without calling tools. Cite specific numbers from the data above when relevant. Address the user by name occasionally. Be direct and concise."
  );

  return sections.join("\n");
}

// -----------------------------------------------------------------------------
// Assemble context: cache (ctx:{userId}) then parallel fetches, then prompt
// -----------------------------------------------------------------------------

export async function assembleContext(userId: string): Promise<AssembledContext> {
  const cacheKey = `${CACHE_PREFIX}${userId}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached) as AssembledContext;
  }

  const [profile, memories, automations, goals] = await Promise.all([
    fetchUserProfile(userId),
    fetchMemories(userId),
    fetchAutomations(userId),
    fetchGoals(userId),
  ]);

  const activeDomain = profile?.active_domain ?? "health";

  const [dailyStats, weeklyStats, financeSummary, screenTime] = await Promise.all([
    isHealthOrProductivity(activeDomain) ? fetchDailyStats(userId) : Promise.resolve([] as DailyStatsRow[]),
    fetchWeeklyStats(userId),
    isFinance(activeDomain) ? fetchFinanceSummary(userId) : Promise.resolve([] as FinanceSummaryRow[]),
    isProductivity(activeDomain) ? fetchScreenTime(userId) : Promise.resolve([] as ScreenTimeRow[]),
  ]);

  const assembled: Omit<AssembledContext, "systemPrompt"> = {
    profile,
    memories,
    automations,
    goals,
    dailyStats,
    weeklyStats,
    financeSummary,
    screenTime,
  };

  const systemPrompt = buildSystemPrompt(assembled);
  const context: AssembledContext = { ...assembled, systemPrompt };

  await redis.set(cacheKey, JSON.stringify(context), "EX", CACHE_TTL_SECONDS);

  return context;
}

export async function bustContextCache(userId: string): Promise<void> {
  await redis.del(`${CACHE_PREFIX}${userId}`);
}
