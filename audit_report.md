# Nexus Codebase Audit Report

## 1. File Tree Overview

### `apps/mobile/` — React Native + Expo SDK 51

```
app/
  _layout.tsx                     # Root: auth → onboarding → app routing
  index.tsx                       # Redirect to (auth)
  (auth)/
    _layout.tsx                   # Stack (fade animation)
    index.tsx                     # Re-exports sign-in
    sign-in.tsx                   # Email/password login
    register.tsx                  # Email/password registration
  (onboarding)/
    _layout.tsx                   # Stack + progress header
    domains.tsx                   # Domain selection (health/finance/productivity/news)
    goals.tsx                     # Goal setup per domain
    notifications.tsx             # Notification prefs + submits onboarding data
  (app)/
    _layout.tsx                   # Tab navigator (5 tabs: Home, Chat, Discover, Stats, Profile)
    index.tsx                     # HomeScreen — dashboard with life score, domains, AI suggestion
    chat.tsx                      # AI chat with SSE streaming, tool indicators
    discover.tsx                  # Automation template gallery with search/filters
    stats.tsx                     # Health/finance/productivity stats with collapsible sections
    automations.tsx               # Automation list with toggle/delete/detail sheet
    profile.tsx                   # User profile, domains, notifications, integrations, AI memory
    places.tsx                    # Saved places with geohashing for location automations

src/
  api/
    client.ts                     # Axios client with MMKV Bearer token interceptor
    agent.api.ts                  # SSE streaming for AI chat (fetch + ReadableStream)
    query-client.ts               # React Query client + useSmartQuery (offline-aware)
  components/
    SkeletonBox.tsx               # Shimmer loading placeholder
    LifeScoreRing.tsx             # SVG ring chart for life score
    LifeScoreSheet.tsx            # Bottom sheet with score breakdown
    SparkLine.tsx                 # Mini SVG sparkline chart
    HeatmapGrid.tsx               # GitHub-style 90-day activity heatmap
    IconInput.tsx                 # Themed input with icon
    Pill.tsx                      # Selection pill chip
    TimeBadge.tsx, TimeSelector.tsx   # Time picker components for onboarding
    MessageBubble.tsx             # Chat message bubble with markdown rendering
    CronPicker.tsx                # Visual cron expression builder
    home/
      GreetingCard.tsx            # Greeting + life score ring
      DomainCard.tsx              # Domain stat card with sparkline
      DomainCardsRow.tsx          # Horizontal scroll of domain cards
      SuggestionCard.tsx          # AI suggestion card
      TodayAutomationsCard.tsx    # Today's automations + activity feed
    automations/
      AutomationCard.tsx          # Swipeable automation card with toggle
      AutomationDetailSheet.tsx   # Modal sheet to edit automation details
    discover/
      TemplateSetupSheet.tsx      # Template configuration sheet with form fields
    stats/
      HealthStats.tsx             # Health metrics display
      FinanceStats.tsx            # Finance metrics display
      ProductivityStats.tsx       # Productivity metrics display
  stores/
    authStore.ts                  # Zustand: auth state, tokens in MMKV
    chatStore.ts                  # Zustand: chat messages, streaming state
    onboardingStore.ts            # Zustand: onboarding progress
  hooks/
    useHealthData.ts              # Health Connect / HealthKit integration
    useScreenTime.ts              # Screen time data collection
    useNetworkStatus.ts           # NetInfo connectivity hook
    useSyncEngine.ts              # Offline-first sync engine for data ingest
  theme/
    ThemeContext.tsx               # React Context for dark/light theming
    colors.ts                     # Color palette definitions
  config/
    env.ts                        # API URL configuration
  utils/
    mmkv.ts                       # MMKV storage wrapper
  data/
    automation-templates.ts       # Predefined automation template definitions
  types/
    index.ts                      # Shared TypeScript type definitions

scripts/
  generate-assets-simple.js       # Programmatic PNG asset generator

Config files: app.json, babel.config.js, metro.config.js, nativewind-env.d.ts,
              tailwind.config.js, tsconfig.json, package.json
```

### `apps/backend/` — Node.js + Express

```
src/
  index.ts                        # Entry point: loads env, calls boot()
  app.ts                          # Express setup: helmet, compression, rate limiting, 6 routers
  config/
    env.ts                        # Zod-validated environment (Postgres, Mongo, Redis, JWT, Gemini)
    db.ts                         # PostgreSQL Pool, Mongoose, ioredis (Upstash-compatible)
    models.ts                     # Mongoose AiMemory schema (MongoDB)
    seeds.sql                     # Seed data for app_categories
    run-seeds.ts                  # Script to run seeds
  auth/
    auth.controller.ts            # POST /auth/register, /login, /refresh, /logout
    auth.service.ts               # bcrypt, JWT sign/verify, Redis refresh sessions
  agent/
    agent.controller.ts           # POST /agent/message (SSE), GET /agent/history, /suggestions, /memory
    agent.service.ts              # processMessage: Gemini tool loop → SSE streaming
    context-assembler.ts          # Assembles 8-section system prompt from all user data
    scheduler.ts                  # BullMQ queue for cron-based automation jobs
    tools/
      definitions.ts             # 10 Gemini FunctionDeclarations
      handlers.ts                 # Tool implementations (create/update/delete automation, queries, memory)
      registry.ts                 # Tool name → handler dispatch
      utils.ts                    # Cron parser with human-readable conversion
  ingest/
    ingest.controller.ts          # POST /ingest/batch: 6 record types, gzip support
  dashboard/
    dashboard.controller.ts       # GET /dashboard/today, /life-score, /weekly-review (AI-generated)
  automation/
    automation.controller.ts      # CRUD: GET/PATCH/DELETE /automations, POST /:id/run, GET /:id/runs
  user/
    user.controller.ts            # Profile, domains, goals, device tokens, permissions, finance upload
  middleware/
    auth.ts                       # JWT verification + DB profile lookup
    validate.ts                   # Zod request body validation
  lib/
    gemini.ts                     # Google Generative AI wrapper: one-shot text + multi-turn tool loop
  types/
    index.ts                      # 276 lines of shared types (enums, table interfaces, API types)
    ambient.d.ts                  # Module declarations for compression, pg
  migrations/
    001_initial_schema.sql        # 14 tables, 1 materialized view, partitioned device_telemetry
    002_add_user_profile_columns.sql
    003_agent_context_columns.sql
    003_user_health_fields.sql
    004_screen_time_fields.sql
    005_ensure_user_health_columns.sql
    run.ts                        # Migration runner (reads .sql files alphabetically)
    apply-health-patch.ts         # One-off patch script

Config: .env.example, tsconfig.json, package.json
```

### `packages/` — Empty (types inlined into each app)

---

## 2. Working Features (Architecturally Sound)

| Feature | Frontend | Backend | Notes |
|---------|----------|---------|-------|
| **Auth flow** | Sign-in, register, token refresh | JWT + bcrypt + Redis sessions | Complete end-to-end. MMKV stores tokens. |
| **Onboarding** | 3-step wizard (domains → goals → notifications) | `POST /user/goals`, `PATCH /user/profile` | Data submitted on final step. |
| **AI Chat (streaming)** | SSE parser in `agent.api.ts`, `useChatStore` | Gemini tool loop with SSE | Clean streaming + tool indicator UI. |
| **Dashboard** | `HomeScreen` consumes `/dashboard/today` | 6 parallel DB queries, score computation | Live life score, domain cards, automations. |
| **Automation CRUD** | List, toggle, edit detail sheet, swipe-to-delete | Full REST + BullMQ scheduling | End-to-end with cron parsing. |
| **Automation templates** | Discover screen with search/filter + setup sheet | Prompt sent to agent chat | Templates generate chat prompts to create automations. |
| **Data ingest** | `useSyncEngine` batches with gzip | `/ingest/batch` handles 6 record types | Idempotent upserts, deduplication. |
| **Profile management** | Edit name, domains, notifications, height/weight | `PATCH /user/profile`, `PATCH /user/domains` | Context cache busted on changes. |
| **AI memories** | View + delete in profile | MongoDB with TTL indexes | Managed via agent tools or profile UI. |
| **Theme system** | Dark/light with 50+ semantic tokens | N/A | Complete color palette with domain-specific colors. |
| **Offline-first queries** | `useSmartQuery` serves cached data when offline | N/A | Graceful network degradation. |

---

## 3. Broken / Incomplete Features

### 🔴 Critical

| # | Issue | Location | Description |
|---|-------|----------|-------------|
| 1 | **Greeting always "Good morning"** | [dashboard.controller.ts](file:///D:/nexus/apps/backend/src/dashboard/dashboard.controller.ts#L175) | `greeting` is hardcoded to `"Good morning, ${name}"` regardless of time of day or timezone. |
| 2 | **Finance score uses hardcoded $100 budget** | [dashboard.controller.ts](file:///D:/nexus/apps/backend/src/dashboard/dashboard.controller.ts#L129) | `computeFinanceScore(spending, 100)` — no actual user budget is stored or used. |
| 3 | **`notification_log` missing `automation_id` column in initial schema** | [001_initial_schema.sql](file:///D:/nexus/apps/backend/src/migrations/001_initial_schema.sql#L109-L120) vs [automation.controller.ts](file:///D:/nexus/apps/backend/src/automation/automation.controller.ts#L118-L128) | `automation.controller.ts` queries `WHERE automation_id = $1` but the column doesn't exist in the schema. Migration needed. |
| 4 | **Duplicate migration numbering (003)** | `003_agent_context_columns.sql` and `003_user_health_fields.sql` | The `run.ts` migration runner sorts alphabetically, so `003_agent_context_columns.sql` runs first. Both may execute, but the numbering gap indicates missed coordination. |
| 5 | **`spending_records` ON CONFLICT (id) fails for AI-parsed inserts** | [user.controller.ts](file:///D:/nexus/apps/backend/src/user/user.controller.ts#L360-L365) | Finance upload inserts records without specifying `id`, so `gen_random_uuid()` fires — the `ON CONFLICT (id)` clause will never match, providing no dedup. |
| 6 | **`query_health` only implements `screen_time` metric** | [handlers.ts](file:///D:/nexus/apps/backend/src/agent/tools/handlers.ts#L111-L138) | `sleep`, `steps`, `deep_work`, and `activity` metrics all return `"Unsupported health metric"`. |
| 7 | **`ingest/batch` has no authentication** | [ingest.controller.ts](file:///D:/nexus/apps/backend/src/ingest/ingest.controller.ts#L260-L262) | Endpoint is publicly accessible — no `requireAuth` middleware. Anyone can push data. |

### 🟡 Moderate

| # | Issue | Location | Description |
|---|-------|----------|-------------|
| 8 | **`mv_weekly_stats` materialized view never refreshed** | [001_initial_schema.sql](file:///D:/nexus/apps/backend/src/migrations/001_initial_schema.sql#L364-L394) | No `REFRESH MATERIALIZED VIEW` scheduler exists — `mv_weekly_stats` is always stale after creation. |
| 9 | **`conversation_history` uses `user_id` column added in migration 003 but queries in agent.service don't set `conversation_id`** | [agent.service.ts](file:///D:/nexus/apps/backend/src/agent/agent.service.ts#L27-L31) | Inserts set `user_id` but the initial schema requires `conversation_id NOT NULL`. This will crash if the DB enforces the NOT NULL constraint. |
| 10 | **News domain has no score computation** | [dashboard.controller.ts](file:///D:/nexus/apps/backend/src/dashboard/dashboard.controller.ts#L128-L134) | Life score only uses health (40%), finance (20%), productivity (40%). News domain has no data pipeline. |
| 11 | **`is_recurring` column referenced but never defined** | [handlers.ts](file:///D:/nexus/apps/backend/src/agent/tools/handlers.ts#L163) | `query_finance` subscription query uses `WHERE is_recurring = true` but `spending_records` schema has no `is_recurring` column. |
| 12 | **Race condition in `spending_records` query** | [handlers.ts](file:///D:/nexus/apps/backend/src/agent/tools/handlers.ts#L196) | `goal_progress` query uses interval string concatenation `($2::int \|\| ' month')::interval` which is a SQL injection-adjacent pattern (though parameterized). |
| 13 | **`target_unit` vs `unit` column naming mismatch** | [handlers.ts](file:///D:/nexus/apps/backend/src/agent/tools/handlers.ts#L216) vs [001_initial_schema.sql](file:///D:/nexus/apps/backend/src/migrations/001_initial_schema.sql#L69) | Code queries `target_unit` but the column is named `unit`. Context assembler also uses `unit AS target_unit` — works via alias but is fragile. |
| 14 | **No BullMQ Worker defined** | [scheduler.ts](file:///D:/nexus/apps/backend/src/agent/scheduler.ts) | Jobs are added to the `automation-jobs` queue but no `Worker` processes them — automations never actually fire. |

### 🟢 Minor

| # | Issue | Location | Description |
|---|-------|----------|-------------|
| 15 | **`TodayAutomationsCard` uses `JSON.stringify` in memo comparison** | [TodayAutomationsCard.tsx](file:///D:/nexus/apps/mobile/src/components/home/TodayAutomationsCard.tsx#L339-L341) | Expensive serialization on every render cycle for prop comparison. |
| 16 | **`notification_log` status query assumes column exists** | [automation.controller.ts](file:///D:/nexus/apps/backend/src/automation/automation.controller.ts#L121) | Queries `status` column on `notification_log` but schema only has `type`, `title`, `body`, etc. |
| 17 | **`goalSchema` in user.controller uses `target_unit` but DB column is `unit`** | [user.controller.ts](file:///D:/nexus/apps/backend/src/user/user.controller.ts#L193) | `COALESCE($4, unit)` works but Zod schema uses `target_unit` key. |

---

## 4. Architectural Concerns

### 4.1 Stack Mismatches

> [!WARNING]
> **AI Provider Mismatch**: The project description states `@anthropic-ai/sdk` (Claude), but the actual backend uses `@google/generative-ai` (Gemini). The env validates `GEMINI_API_KEY`. The code is fully migrated to Gemini — the Anthropic reference is stale documentation.

### 4.2 Database Design

- **`device_telemetry` partitions only cover 2026**: Hardcoded monthly partitions from `2026-01` to `2026-12`. No partition management for 2027+.
- **`stats` stored as JSONB blobs**: `user_daily_stats.stats` is a loose JSONB object. No type safety on the DB side — any field can be set. The context assembler casts with `->>` which returns `NULL` for missing keys (safe but implicit).
- **No database migration tracking**: `run.ts` re-runs all `.sql` files alphabetically on every invocation. If `001_initial_schema.sql` runs twice, it crashes on `CREATE TYPE` (not `IF NOT EXISTS`).

### 4.3 Security

- **`/ingest/batch` is unauthenticated** — the most critical security gap.
- **JWT secret falls back to hardcoded `"dev-secret-change-me"`** in `auth.service.ts` (line 7). Production should never use env fallback for secrets.
- **No CORS configuration** — `app.ts` doesn't set CORS headers. The mobile app uses same-origin-less `fetch`, but any client can hit the API.
- **Rate limiter per IP, not per user** for global routes. Agent endpoint has per-user limiting (20/min), which is good.

### 4.4 Frontend Architecture

- **Mixed styling**: NativeWind `className` props are mixed with inline `StyleSheet.create` and raw `style` objects across the same components. Should standardize.
- **No error boundaries**: Screens don't have React error boundaries — a crash in any component takes down the tab.
- **No `Suspense` or loading states for lazy routes**: All screens are eagerly loaded.
- **Chat stores entire message history in Zustand memory**: No virtualization or pagination of the message array beyond initial history fetch.

### 4.5 Backend Architecture

- **Monolith controller pattern**: Each domain has a single controller file that handles routing, validation, and business logic. For the current scale this is fine, but there's no service layer separation for `dashboard`, `ingest`, or `user`.
- **No request-level database transactions**: Multi-step operations (e.g., `create_automation` → add to queue → bust cache) don't use transactions. If `addToQueue` fails, the automation is in DB but not scheduled.
- **Context assembler caches full system prompt in Redis for 60s**: If user data changes rapidly (e.g., new spending records), the AI sees stale data. The `bustContextCache` function helps, but ingest doesn't call it.

---

## 5. Missing Features

| Feature | Current State | Priority |
|---------|--------------|----------|
| **BullMQ Worker** | Queue exists but no worker processes jobs | 🔴 Critical |
| **Push notifications** | `device_tokens` table exists, tokens saved, but no push delivery (no Firebase/APNs integration) | 🔴 Critical |
| **News domain data pipeline** | No news ingestion, no score, no queries | 🟡 High |
| **Finance budget management** | Budget hardcoded to $100 | 🟡 High |
| **Health query tool completeness** | Only `screen_time` metric works | 🟡 High |
| **Account deletion** | UI button exists in profile but no backend endpoint | 🟡 High |
| **Data export** | UI button exists in profile but no backend endpoint | 🟡 High |
| **Recurring spending detection** | `is_recurring` referenced but doesn't exist in schema | 🟡 Medium |
| **Places/geofencing backend** | Frontend saves places locally but backend has no places table or geofence triggers | 🟡 Medium |
| **Weekly review enhancements** | Only uses sleep + screen correlation. No finance or productivity data | 🟢 Low |
| **Shared types package** | `packages/` is empty; types duplicated in both `apps/mobile/src/types/` and `apps/backend/src/types/` | 🟢 Low |
| **Testing** | Zero test files in the entire codebase | 🟡 High |

---

## 6. Native Module Dependencies

### Mobile (`apps/mobile/package.json`)

| Module | Purpose | Requires Native Build |
|--------|---------|----------------------|
| `expo` (SDK 51) | Core framework | ✅ (prebuild) |
| `expo-router` v3 | File-based routing | ❌ (JS only) |
| `react-native-reanimated` | Animations | ✅ |
| `react-native-gesture-handler` | Gestures (swipe-to-delete) | ✅ |
| `react-native-svg` | SVG charts (SparkLine, LifeScoreRing) | ✅ |
| `@gorhom/bottom-sheet` | Bottom sheet modal | ✅ (depends on reanimated + gesture handler) |
| `react-native-mmkv` | Fast local KV storage | ✅ |
| `nativewind` | Tailwind CSS for RN | ❌ (JS + babel) |
| `@react-native-community/netinfo` | Network status detection | ✅ |
| `@react-native-community/datetimepicker` | Time picker in template setup | ✅ |
| `expo-location` | GPS for places | ✅ |
| `expo-health` (if used) | Health data | ✅ (HealthKit/Health Connect) |
| `victory-native` | Data visualization charts | ✅ (depends on react-native-svg) |
| `ngeohash` | Geohashing for places | ❌ (JS only) |

### Backend (`apps/backend/package.json`)

| Module | Purpose | Notes |
|--------|---------|-------|
| `pg` | PostgreSQL driver | System dep: PostgreSQL 14+ |
| `mongoose` | MongoDB ODM | System dep: MongoDB 5+ |
| `ioredis` | Redis client | System dep: Redis 6+ (or Upstash) |
| `bullmq` | Job queue | Requires Redis |
| `@google/generative-ai` | Gemini AI SDK | API key required |
| `bcryptjs` | Password hashing | ❌ (pure JS) |
| `jsonwebtoken` | JWT signing | ❌ (pure JS) |
| `zod` | Schema validation | ❌ (pure JS) |
| `helmet` | HTTP security headers | ❌ (JS only) |
| `compression` | Response compression | ❌ (JS only) |
| `express-rate-limit` | Rate limiting | ❌ (JS only) |

---

## 7. Prioritized Fix List

### Tier 1 — Data Integrity & Security (Fix Immediately)

1. **Add `requireAuth` to `/ingest/batch`** — unauthenticated data ingestion is the biggest security hole
2. **Add `automation_id` column to `notification_log`** — queries crash without it
3. **Add `status` column to `notification_log`** — run history queries reference it
4. **Fix `conversation_history.conversation_id` NOT NULL** — either make nullable or generate a conversation ID per user session
5. **Remove JWT secret fallback** in `auth.service.ts` — use only env var, fail fast

### Tier 2 — Core Functionality (Fix This Week)

6. **Create BullMQ Worker** — automations are scheduled but never executed
7. **Implement remaining `query_health` metrics** — `sleep`, `steps`, `deep_work`, `activity`
8. **Add `is_recurring` column to `spending_records`** or remove subscription query
9. **Fix finance budget** — store user-defined budget in `users` or `goals` table
10. **Fix time-aware greeting** — use user's timezone from profile

### Tier 3 — Feature Completeness (Fix This Sprint)

11. **Add push notification delivery** (Firebase Cloud Messaging + APNs via Expo Push)
12. **Add account deletion endpoint** (`DELETE /user/account`)
13. **Add data export endpoint** (`GET /user/export`)
14. **Implement news domain pipeline** (RSS/API ingestion + scoring)
15. **Add migration tracking table** (`schema_migrations`) to prevent re-runs

### Tier 4 — Architecture & Quality (Ongoing)

16. **Standardize styling** — pick NativeWind OR `StyleSheet.create`, not both
17. **Add React error boundaries** to screen layouts
18. **Add database transactions** to multi-step operations
19. **Bust context cache on data ingest** (or reduce cache TTL)
20. **Add test infrastructure** — at minimum, Jest for backend handlers + tools
21. **Create 2027 partitions** for `device_telemetry`
22. **Refresh `mv_weekly_stats`** — add a cron job or trigger
23. **Consolidate shared types** — either resurrect `packages/shared-types` or accept duplication

---

## Summary

Nexus is an ambitious personal AI assistant with a **solid architectural foundation**: proper JWT auth with refresh tokens, SSE streaming AI chat with tool calling, an offline-first sync engine, and a comprehensive PostgreSQL schema with 14 tables. The Gemini integration is clean and the mobile UI is polished with theming, animations, and component composition.

The **critical gaps** are: unauthenticated ingest endpoint, no BullMQ worker to process automation jobs, several schema-code mismatches (`notification_log.automation_id`, `notification_log.status`, `spending_records.is_recurring`), and the `query_health` tool only implementing 1 of 5 metrics. The news domain is entirely scaffolded but has no data pipeline.

Fixing the **Tier 1 security and data integrity issues** should take 1-2 days. **Tier 2 core functionality** brings the automation system and AI tools online. **Tier 3** adds the user-facing features that are wired in the UI but missing on the backend.
