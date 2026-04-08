// =============================================================================
// Enums (shared between mobile and backend — match PostgreSQL schema)
// =============================================================================

export type SubscriptionTier = "free" | "pro" | "team";

export type ActiveDomain = "health" | "finance" | "productivity" | "news";

export type GoalDomain = "health" | "finance" | "productivity";

export type SessionType = "sleep" | "workout" | "deep_work" | "commute";

export type SessionSource =
  | "device_detected"
  | "healthkit"
  | "health_connect"
  | "user_manual";

export type PlaceType =
  | "home"
  | "work"
  | "gym"
  | "transit"
  | "dining"
  | "retail"
  | "medical"
  | "other";

export type SpendingCategory =
  | "dining"
  | "groceries"
  | "transport"
  | "entertainment"
  | "subscriptions"
  | "utilities"
  | "health"
  | "shopping"
  | "other";

export type AutomationType = "scheduled" | "triggered" | "chain";

export type AutomationStatus = "success" | "failed" | "skipped";

export type NotificationType =
  | "briefing"
  | "automation"
  | "suggestion"
  | "alert"
  | "urgent";

export type MemoryType = "fact" | "preference" | "pattern" | "goal_update";

export type MemorySource =
  | "conversation"
  | "health_data"
  | "finance_data"
  | "system";

export type AppBucket =
  | "productivity"
  | "health"
  | "entertainment"
  | "social"
  | "other";

export type Platform = "android" | "ios";

export type SyncRecordType =
  | "activity_session"
  | "location_visit"
  | "device_telemetry"
  | "spending_record"
  | "app_usage_session";

// =============================================================================
// Table interfaces (mirror PostgreSQL schema columns)
// =============================================================================

export interface User {
  id: string;
  email: string;
  password_hash: string;
  subscription_tier: SubscriptionTier;
  active_domain: ActiveDomain;
  created_at: string;
  updated_at: string;
  /** Stored height for BMI; optional until set in onboarding or profile */
  height_cm?: number | null;
  weight_kg?: number | null;
  /** Derived from date_of_birth; read-only in API */
  age?: number | null;
}

export interface Goal {
  id: string;
  user_id: string;
  domain: GoalDomain;
  title: string;
  target_value: number | null;
  current_value: number;
  target_unit: string | null;
  deadline: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Automation {
  id: string;
  user_id: string;
  type: AutomationType;
  name: string;
  config: Record<string, unknown>;
  last_run_at: string | null;
  last_status: AutomationStatus | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationLog {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ActivitySession {
  id: string;
  user_id: string;
  session_type: SessionType;
  source: SessionSource;
  started_at: string;
  ended_at: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface LocationVisit {
  id: string;
  user_id: string;
  place_type: PlaceType;
  started_at: string;
  ended_at: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceTelemetry {
  id: string;
  user_id: string;
  platform: Platform;
  screen_on_minutes: number;
  battery_level_start: number | null;
  battery_level_end: number | null;
  recorded_at: string;
  created_at: string;
}

export interface SpendingRecord {
  id: string;
  user_id: string;
  amount_cents: number;
  category: SpendingCategory;
  merchant: string | null;
  recorded_at: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  tool_calls: unknown[] | null;
  created_at: string;
}

export interface UserDailyStats {
  id: string;
  user_id: string;
  stat_date: string;
  stats: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface UserWeeklyStats {
  id: string;
  user_id: string;
  week_start: string;
  stats: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ScreenTimeDaily {
  id: string;
  user_id: string;
  stat_date: string;
  total_screen_minutes: number;
  social_minutes: number | null;
  productivity_minutes: number | null;
  entertainment_minutes: number | null;
  top_app_package: string | null;
  top_app_minutes: number | null;
  unlock_count: number | null;
  platform: Platform;
  created_at: string;
  updated_at: string;
}

export interface AppUsageSession {
  id: string;
  user_id: string;
  app_bucket: AppBucket;
  package_name: string;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface AppCategory {
  id: string;
  package_name: string;
  bucket: AppBucket;
  created_at: string;
  updated_at: string;
}

export interface AppUsageGoalLink {
  id: string;
  app_usage_session_id: string;
  goal_id: string;
  created_at: string;
}

// =============================================================================
// Generic / API types
// =============================================================================

export interface SyncRecord<T> {
  id: string;
  type: SyncRecordType;
  payload: T;
  created_at: string;
  synced: boolean;
  attempts: number;
  last_attempt_at: string | null;
  error: string | null;
}

export interface ApiResponse<T> {
  data: T;
  error?: string;
}

export interface ToolCall {
  tool: string;
  input: unknown;
  result: unknown;
}

export interface AgentMessage {
  role: "user" | "assistant";
  content: string;
  tool_calls?: ToolCall[];
}

