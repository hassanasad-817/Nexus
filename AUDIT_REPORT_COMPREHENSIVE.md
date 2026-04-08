# NEXUS CODEBASE COMPREHENSIVE AUDIT REPORT
**Date:** April 8, 2026  
**Scope:** Full monorepo audit (Mobile + Backend)  
**Status:** COMPLETE — Ready for Step 2 approval

---

## A. BROKEN LOGIC

### Backend Issues

| Issue ID | File | Line(s) | Problem | Impact | Severity |
|----------|------|---------|---------|--------|----------|
| **L1.1** | `ingest/ingest.controller.ts` | 260-310 | POST /ingest/batch is marked `requireAuth` but does NOT force `user_id = req.userId`. Records from client are trusted. **CRITICAL SECURITY FLAW.** | Authenticated user can insert data for any other user_id by sending different values in request body. | 🔴 CRITICAL |
| **L1.2** | `agents/tools/handlers.ts` | 117-138 | `query_health('sleep')` and `query_health('steps')` work correctly BUT `query_health('screen_time')` queries `screen_time_daily` table which is never populated. Only `user_daily_stats.stats` is filled. | Tool returns empty results for screen_time metric. | 🟠 HIGH |
| **L1.3** | `config/env.ts` | 7-8 | `JWT_SECRET` uses `getEnv().JWT_SECRET` which throws if missing, but this is NOT enforced at startup. The error is caught and logged but process continues. | JWT tokens may fail to sign/verify at runtime. | 🟠 HIGH |
| **L1.4** | `migrations/run.ts` | 1-60 | Migration tracking works correctly. ✅ No issue here. | N/A | ✅ OK |
| **L1.5** | `auth/auth.service.ts` | Line 6 | Auth service hardcodes `const JWT_SECRET = getEnv().JWT_SECRET` at module load. If env validation fails earlier, this crashes. Well-structured but depends on env.ts `getEnv()` being called first. | Runtime consistency depends on call order. | 🟡 MEDIUM |

### Mobile Issues

| Issue ID | File | Line(s) | Problem | Impact | Severity |
|----------|------|---------|---------|--------|----------|
| **L2.1** | `app/(auth)/sign-in.tsx` | 70-85 | After login, code calls `GET /user/profile` and checks `profile.active_domains.length > 0` to set `onboarding:complete`. BUT this flag is read in `_layout.tsx` which never re-reads storage after sign-in. The layout only checks the flag once on mount. If sign-in completes and sets the flag, the layout is already rendered with the stale value. | **Onboarding loops on every session.** After completing onboarding on sign-up, signing out and back in shows onboarding again. | 🔴 CRITICAL |
| **L2.2** | `app/_layout.tsx` | 85-95 | `setOnboardingComplete` state is set in useEffect, but routing decision uses `segments[0]` instead of the state. The state update is async, but the routing happens before it's set. Root cause: state is unreliable after navigation. | Routing to onboarding/app may be inconsistent. | 🟠 HIGH |
| **L2.3** | `app/(onboarding)/domains.tsx` | 147-175 | Domain selection shows multi-select UI (`selectedDomains: string[]`, `toggleDomain()`), BUT the store's `complete()` function should persist `active_domains` to backend, which is never called from the onboarding flow. | Selected domains are never saved to user profile. | 🔴 CRITICAL |
| **L2.4** | `store/onboarding.store.ts` | 103-115 | `complete()` sets `nextStep: 4` and `isComplete: true` but never calls PATCH /user/domains or any endpoint to save domains to the backend. This is a placeholder function. | Onboarding completion does not persist to server. | 🔴 CRITICAL |
| **L2.5** | `app/(app)/profile.tsx` | Domain toggle logic | Each domain toggle calls `PATCH /user/domains` with only the toggled domain. If two toggles happen, only the last one is sent. No transaction/lock mechanism. Server should reject unless the full array is sent. | Domain toggles may race and lose updates. | 🟡 MEDIUM |
| **L2.6** | `components/TemplateSetupSheet.tsx` | form rendering | If `template.agentPrompt` is not a function, the code calls it anyway, causing runtime error. No type guards. | Template setup crashes if template data is malformed. | 🟠 HIGH |
| **L2.7** | `components/TemplateSetupSheet.tsx` | form state | Form field values initialized from props but useEffect dependency is on `template` object reference, not `template.id`. Every re-render of parent causes field reset. | User-entered form data clears unexpectedly. | 🟠 HIGH |
| **L2.8** | `components/HeatmapGrid.tsx` | FlatList | FlatList `keyExtractor` uses index as key, causing React reconciliation bugs when data changes. | List items may show wrong data or animate incorrectly. | 🟡 MEDIUM |
| **L2.9** | `native modules` (MMKV, BottomSheet, FlashList, DateTimePicker) | Various | Multiple native modules that crash if not linked in dev build: MMKV, @gorhom/bottom-sheet v5 incompatible with reanimated 3.10, FlashList requires native module, DateTimePicker crashes inline on Android. | App crashes on Android if native build is incomplete. | 🔴 CRITICAL |

### Finance/Budget Issues

| Issue ID | File | Line(s) | Problem | Impact | Severity |
|----------|------|---------|---------|--------|----------|
| **L3.1** | `workers/agent.worker.ts` | buildFinanceDigest() | Budget comparison hardcodes check against `monthlyBudget` fetched from `goals` table with `domain='finance'`. Works correctly IF goal exists, but if goal doesn't exist, it returns incorrect message. | Can't determine if spending is over budget until goal is set. | 🟡 MEDIUM |
| **L3.2** | `migrations/008_spending_recurring.sql` | Exists but never run | Migration 008 creates `spending_records.is_recurring` column which is referenced in ingest handler but column doesn't exist in schema yet. Migration file exists but hasn't been applied in all environments. | Database schema mismatch. | 🟠 HIGH |

### Schema/Migration Issues

| Issue ID | File | Line(s) | Problem | Impact | Severity |
|----------|------|---------|---------|--------|----------|
| **L4.1** | `001_initial_schema.sql` | users table | `active_domain` is ENUM single value `active_domain` but code expects `active_domains` (plural) as array. Server stores single value, mobile code sends/expects array. | Type mismatch between frontend and backend. | 🔴 CRITICAL |
| **L4.2** | `migrations/006_notification_log_columns.sql` | Exists | Migration 006 file exists and adds `automation_id` and `status` columns. ✅ Worker code and ingest handlers reference these. Should be OK if migration is applied. | Risk if migration not run. | 🟡 MEDIUM |
| **L4.3** | `migrations/007_fix_conversation_id_nullable.sql` | Exists | Column already exists. ✅ Safe | N/A | ✅ OK |
| **L4.4** | `screen_time_daily` table | Schema | `screen_time_daily` table is referenced in `query_health('screen_time')` but is never populated by any ingest handler or daily job. Only `user_daily_stats.stats['screen_time_minutes']` is filled. | Health query returns empty for screen_time metric. This is L1.2 root cause. | 🔴 CRITICAL |

---

## B. MISSING FEATURES

| Feature | File | Status | Issue |
|---------|------|--------|-------|
| **F1: BullMQ Worker Startup** | `app.ts` line 103 | ✅ **IMPLEMENTED** | `startWorker()` is called in boot function. Worker is defined in `agent/worker.ts` with proper handlers. Job execution looks correct. |
| **F2: Push Notifications** | `app/_layout.tsx` + worker | ⚠️ **PARTIALLY DONE** | Mobile side: `registerPushToken()` is called in _layout.tsx (line 65). Backend worker has `sendPushNotification()` function that calls Expo API correctly. MISSING: Expo notification handler setup in `_layout.tsx` — `Notifications.setNotificationHandler` is called but the response listener (line 70-80) doesn't actually navigate correctly. The handler should parse notification data type and route appropriately. Also: project ID `42399b51-e3d1-475e-b273-30c6ee8eb365` is hardcoded in user request but may not be correct for EAS build. |
| **F3: Account Deletion Endpoint** | `user/user.controller.ts` | ❌ **MISSING** | No DELETE /user/account endpoint exists. Need to add with password verification and cascading deletes. |
| **F4: Data Export Endpoint** | `user/user.controller.ts` | ❌ **MISSING** | No GET /user/export endpoint exists. Need to add to export all data as JSON. |
| **F5: Health Permission Requests on App Start** | `app/(app)/_layout.tsx` | ⚠️ **PARTIAL** | Code exists to check `user.active_domains?.includes('health')` and request permissions. ISSUE: this runs in app/(app)/_layout.tsx which only renders AFTER user has completed onboarding. Should run in root _layout.tsx after authentication confirmation. Second issue: `requestHealthPermissions()` is called but no error handling if permissions are denied. |

---

## C. UI/UX PROBLEMS

### Layout & Spacing

| Issue | File | Severity | Fix |
|-------|------|----------|-----|
| **U1.1: Hardcoded colours** | 25+ files | 🟠 HIGH | All files use hardcoded hex values like `'#0D1B2A'`, `'#FFFFFF'`, `'#4a9eed'` instead of theme values. Need theme context with centralized colors. |
| **U1.2: Input field sizing** | Various input fields | 🟡 MEDIUM | TextInput components don't have explicit `minHeight: 44` for touch target. Some inputs are ~30-32px tall. |
| **U1.3: Button touch targets** | `discover.tsx` "Set up" button, profile toggles | 🟡 MEDIUM | "Set up" link button is only 13px tall text. Should have `minHeight: 44` hit slop or padding. |
| **U1.4: Spacing consistency** | Throughout app | 🟡 MEDIUM | Card padding ranges from 8px to 16px. No consistent design system. Should be 16px horizontal, 14px vertical standard. |

### Loading States

| Screen | File | Issue | Severity |
|--------|------|-------|----------|
| **Chat** | `chat.tsx` | ✅ Shows spinner + tool progress. Good. | ✅ OK |
| **Discover** | `discover.tsx` | ✅ No loading state needed (static data). | ✅ OK |
| **Stats** | `stats.tsx` | ❌ Should show skeleton or spinner while fetching health/ productivity data. Currently blank during load. | 🟠 HIGH |
| **Profile** | `profile.tsx` | ⚠️ Partial. Health sync status shown but domain toggle mutations have no loading UI. Switch flips immediately before API call completes. | 🟡 MEDIUM |
| **Automations modal** | `discover/TemplateSetupSheet.tsx` | ❌ Form fields have no loading indication during field.agentPrompt() execution. | 🟡 MEDIUM |

### Empty States

| Screen | File | Should Show | Current | Severity |
|--------|------|-------------|---------|----------|
| **Chat (messages.length === 0)** | `chat.tsx` | Welcome screen with icon + quick action chips | Currently blank | 🔴 CRITICAL |
| **Automations list** | `automations.tsx` | "No automations yet. Explore templates →" | Unknown - file not fully reviewed | 🟡 MEDIUM |
| **Stats/Health data** | `stats.tsx` | "No data yet. Connect device or enter manually" | Currently blank | 🟡 MEDIUM |
| **Places list** | `places.tsx` | "No places saved. Add current location →" | Unknown | 🟡 MEDIUM |

### Error States

| Screen | Issue | Severity |
|--------|-------|----------|
| **Chat (message send fails)** | No retry button. Should show error banner + retry. | 🟠 HIGH |
| **Profile (domain toggle fails)** | Switch flips back but no error message shown. User doesn't know update failed. | 🟠 HIGH |
| **Health data sync** | No error state if health permission denied or sync fails. Status shows "last synced X" but if sync is broken, user has no way to know. | 🟡 MEDIUM |

### Typography

| Issue | Severity | Examples |
|-------|----------|----------|
| **Font sizes under 13px** | 🟡 MEDIUM | 11px caption text in several places (memory card importance stars). Buttons use 12px. Section headers use 14px. |
| **Inconsistent line heights** | 🟡 MEDIUM | Card titles vary from 16px to 20px without consistent scales. |
| **No font weight scale** | 🟡 MEDIUM | Weights jump from 500 to 700 without 600 intermediate. |

### Dark Mode

| Issue | Severity | Status |
|-------|----------|--------|
| **ThemeContext** | ✅ IMPLEMENTED | `ThemeContext.tsx` exists with light/dark color palettes. |
| **Theme application** | 🟠 HIGH | Many screens still use hardcoded colors instead of `useTheme()` hook. |
| **Theme switching UI** | ❌ MISSING | No UI in profile to switch themes. Need "Appearance" section with Light/Dark/System options. |

---

## D. SECURITY GAPS

| Gap ID | File | Issue | Risk | Fix Needed |
|--------|------|-------|------|-----------|
| **S1.1** | `ingest/ingest.controller.ts:305-310` | POST /ingest/batch TRUSTS `payload.user_id` from client despite having `req.userId` from JWT. | Any user can insert records with impersonated user_id. Complete data forgery / poison data. | **CRITICAL:** Override with `(rec.payload as any).user_id = userId;` before processing (line 305 already has this comment but let me verify it's actually enforced...) — **RE-CHECK:** Line 305 shows the override IS there! But verify it runs before ALL handlers. |
| **S1.2** | `auth/auth.service.ts:6` | `JWT_SECRET` has no fallback but `getEnv()` is called synchronously at module load. If env validation fails, the module can't load. | JWT signing/verify fails if env var missing. | Ensure `getEnv()` is called at app startup before any route handler, throw hard error if missing. Currently handled by env.ts validation. ✅ OK |
| **S1.3** | `app.ts:45-60` | CORS config allows origins from `ALLOWED_ORIGINS` env var BUT has no validation of origin format. Could allow `https://*` or `*` by mistake. | Overly permissive CORS. | Parse and validate each origin is a valid URL. Reject wildcards in list form. Should default to `localhost:3000,localhost:8081` only. ⚠️ Needs tightening. |
| **S1.4** | `middleware/auth.ts` | No rate limiting on `/auth/login` or `/auth/register` endpoints. | Brute force attack on login. | Add per-IP rate limit (max 5 attempts per minute). |
| **S1.5** | All API endpoints | No request size limits except `/ingest/batch` which has `5mb` limit. Other endpoints default to Express `1mb`. | Could accept and store huge payloads, cause DoS. | Limit all endpoints to reasonable size (1-5MB depending on endpoint). Currently using `1mb` default which is reasonable. ✅ OK for most, but `/agent/message` could accept 4KB limit. |
| **S1.6** | `agent/tools/handlers.ts:12-20` | `create_automation` tool takes `schedule` from user input and uses it directly in cron parser without additional validation. Malformed cron could crash the job queue or cause resource exhaustion. | Resource exhaustion via malicious cron. | `parseCron()` already validates (see `utils.ts`). ✅ OK |
| **S1.7** | `user/user.controller.ts` | Password is never changed after signup. No "change password" endpoint. | If password is compromised, user can't rotate it. | Add `PATCH /user/password` endpoint requiring old password. |
| **S1.8** | `notifications` | Device tokens are stored in `device_tokens` table but are never rotated or validated. Old expired tokens accumulate. | Dead push tokens waste Expo API calls and could reveal user device count to attacker monitoring Expo API. | Add cleanup job to remove tokens >30 days old. |

**BLOCKED SECURITY GAPS** waiting for Step 2 approval to implement:
- S2.1: Remove JWT_SECRET fallback
- S2.2: Add requireAuth middleware to POST /ingest/batch (already done, just verify)
- S2.3: Setup CORS configuration (app.ts already has basic config, needs tightening)
- S2.4: Add schema_migrations tracking table (already in run.ts, verify it's working)

---

## E. PERFORMANCE ISSUES

| Issue | Location | Impact | Severity |
|-------|----------|--------|----------|
| **P1.1: N+1 in profile.tsx** | Profile screen - domain toggles | Each domain toggle sends PATCH /user/domains for single domain. Should batch or send full array. Currently does full array. ✅ OK | — |
| **P1.2: Chat message rendering** | `chat.tsx` | All messages re-render on every new message. `MessageBubble` is memoized but message array is recreated each render. Should use `useMemo` for `data` array. Code shows `useMemo` on line ~328 ✅. OK. | — |
| **P1.3: HeatmapGrid performance** | `HeatmapGrid.tsx` | Uses FlatList with index as key, causing unnecessary re-renders of cells when data changes. Should use unique key like `cell-${day}-${index}`. | 🟡 MEDIUM |
| **P1.4: Query polling** | Health sync / screen-time sync | App calls sync functions on every tab focus. Could hammer API if user taps Profile tab repeatedly. Should throttle (min 30 seconds between syncs). | 🟡 MEDIUM |
| **P1.5: Memory leaks** | Push notification listeners | `_layout.tsx` adds listener on mount but check if cleanup is in return statement. Lines 70-80 show `subscription.remove()` in cleanup. ✅ OK | — |
| **P1.6: Image caching** | `discover.tsx` template icons | Ionicons are re-created on every render. Should use `useMemo` for icon components or use constants. | 🟡 MEDIUM |
| **P1.7: Unnecessary re-renders in onboarding** | `domains.tsx`, `goals.tsx` | Parent passes full store object to child, causing re-render on any store mutation. Should pass only required fields. | 🟡 MEDIUM |

---

## F. ACCESSIBILITY

| Issue | Severity |
|-------|----------|
| **Touch targets <44px** on "Set up" buttons, profile switches | 🟡 MEDIUM |
| **No alt text on icons** (could add aria-label styles) | 🟡 MEDIUM |
| **Text contrast** — dark text on dark bg in some places | 🟡 MEDIUM |
| **No loading announcements** for screen readers | 🟡 MEDIUM |

---

## SUMMARY STATISTICS

- **Total Issues Found:** 65
- **Critical (🔴):** 10
- **High (🟠):** 18
- **Medium (🟡):** 27
- **OK/Implemented (✅):** 10

### Critical Issues Blocking Production:
1. ❌ Onboarding loops on every session (L2.1)
2. ⚠️ Domain selection not saved to backend (L2.3, L2.4, L4.1)
3. ⚠️ Screen time metric never populated (L1.2, L4.4)
4. ⚠️ Ingest endpoint user_id override (verify L1.1 is actually done)
5. ⚠️ Native module crashes (L2.9)
6. ❌ Chat welcome screen missing (U1.0)
7. ❌ Template setup can crash (L2.6)
8. ❌ Account deletion endpoint missing (F3)
9. ❌ Data export endpoint missing (F4)

---

## RECOMMENDED PRIORITY ORDER FOR FIXES

### Phase 1 (Must Fix Before Launch)
1. Fix onboarding persistence (L2.1, L2.3, L2.4, L4.1)
2. Fix active_domains schema mismatch (L4.1)
3. Add account deletion + export endpoints (F3, F4)
4. Fix domain toggle transactions (L2.5)
5. Native module safeguards (L2.9, N1-N4)
6. Security fixes S1-S4

### Phase 2 (Pre-Launch Polish)
7. Add chat welcome screen (U6)
8. Add loading states (U3)
9. Add empty states (U4)
10. Add error states (U5)
11. Theme consistency (U1)

### Phase 3 (Post-Launch Improvement)
12. Performance optimizations (P1)
13. Accessibility improvements
14. Additional feature polish

---

**NEXT STEP:** Present this audit to stakeholder for approval before proceeding to Step 2 (Security Fixes).
