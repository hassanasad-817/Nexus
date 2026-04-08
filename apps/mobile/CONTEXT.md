# Mobile App Context (apps/mobile)

## Overview
Expo-based mobile application using `expo-router`, `nativewind`, and `victory-native`. Targeted for Android and iOS.

## Current Status
- **Build Status**: Native Android build using SDK 35 (`compileSdkVersion`) and SDK 34 (`targetSdkVersion`).
- **Critical Patches**:
  - `node_modules/expo-modules-core/.../PermissionsService.kt`: Patched for SDK 35 nullability.
  - `node_modules/react-native-screens/.../ScreenStack.kt`: Patched `removeLast()` for API compatibility.
- **Pending**: Verifying Skia initialization stability on Android.

## Recent Changes
| Date | Change | Author | Summary |
|------|--------|--------|---------|
| 2026-03-24 | SDK 35 Patch & Rebuild | Antigravity AI | Fixed build-time Kotlin errors and runtime Skia/Screens crashes. |
| 2026-03-24 | TargetSDK Revert | Antigravity AI | Reverted `targetSdkVersion` to 34 to resolve Skia `CatalystInstance` error. |

## Local Context Details
- **Entry point**: `app/_layout.tsx`
- **Native Config**: `app.json` (uses `expo-build-properties`)

## Prompt Suggestions
- "CHECK d:/nexus/apps/mobile/CONTEXT.md FOR LATEST NATIVE PATCHES BEFORE REBUILDING."
- "UPDATE d:/nexus/apps/mobile/CONTEXT.md AFTER MODIFYING NATIVE CODE OR APP.JSON."
