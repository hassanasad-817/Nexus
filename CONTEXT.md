# Nexus Project Root Context

## Overview
Nexus is a monorepo containing a mobile application (Expo) and a backend service (Node.js/TypeScript). It uses `pnpm` for workspace management.

## Current Standings (2026-03-24)
- **Backend**: Successfully running locally (`apps/backend`). Connected to PostgreSQL and Redis.
- **Mobile**: Under active troubleshooting for Android native build errors (SDK 35 migration).
- **Environment**: Targeting Android SDK 35 (latest) to satisfy Expo module requirements.

## Key Directories
- [apps/mobile/CONTEXT.md](file:///d:/nexus/apps/mobile/CONTEXT.md): Expo mobile application source and native configurations.
- [apps/backend/CONTEXT.md](file:///d:/nexus/apps/backend/CONTEXT.md): Backend service with API controllers, agents, and data ingestion.
- [packages/](file:///d:/nexus/packages): Shared internal packages used by apps.

## Recent Changes (Project Wide)
| Date | Change | Author | Summary |
|------|--------|--------|---------|
| 2026-03-24 | Android SDK 35 Migration Fixes | Antigravity AI | Resolved `expo-modules-core` & `react-native-screens` Kotlin errors and Skia crash. |

## Prompt Suggestions for Continuity
- "UPDATE THE CHANGES MADE IN d:/nexus/CONTEXT.md AND SYNC WITH RELEVANT SUBDIRECTORIES."
- "READ THE CURRENT STATUS FROM d:/nexus/CONTEXT.md BEFORE STARTING NEW TASKS."
