# Nexus mobile

## API URL (local backend)

1. **`apps/mobile/.env`** (recommended) — `EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP:3000`  
   Expo Metro inlines this into the JS bundle. Copy from `.env.example` and adjust the IP.

2. **`app.json` → `expo.extra.EXPO_PUBLIC_API_URL`** — fallback if `.env` is missing.

Use **`import { env } from "@/config/env"`** and **`env.apiUrl`** everywhere (not raw `process.env` alone).

### HTTP to your PC (Android)

Plain **`http://` to a LAN IP** is blocked by default. This project sets **`usesCleartextTraffic: true`**.  
After changing that, **rebuild the native app** (not just Metro):

```bash
pnpm --filter mobile exec expo run:android
```

Then start Metro: `pnpm dev`.

### After changing `.env` or `app.json` API URL

Restart Metro with cache clear: `pnpm dev -- --clear` (or `expo start -c`).
