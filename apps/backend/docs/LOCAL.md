# Local backend setup

## 1. PostgreSQL

Create a database (default name: `nexus`):

**Windows (PowerShell, if `psql` is on PATH):**

```powershell
$env:PGPASSWORD = "postgres"
psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE nexus;"
```

**Or** use pgAdmin / any SQL client:

```sql
CREATE DATABASE nexus;
```

Connection string format:

```env
POSTGRES_URL=postgresql://postgres:postgres@localhost:5432/nexus
```

## 2. MongoDB

Install and start MongoDB locally, or use Docker:

```bash
docker run -d -p 27017:27017 --name nexus-mongo mongo:7
```

```env
MONGO_URL=mongodb://127.0.0.1:27017/nexus
```

## 3. Redis (Upstash)

You can either:

- **Use Upstash REST credentials** — set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` only (do not set `REDIS_URL`). The server derives a `rediss://` URL for [BullMQ](https://upstash.com/docs/redis/integrations/bullmq).
- **Or** paste the full **Redis** connection string from the Upstash console as `REDIS_URL` (overrides the derivation above).

If TCP auth fails, open Upstash → your database → **Redis** tab and use the **Redis password** with `REDIS_URL` as documented in `.env.example`.

If you see **`getaddrinfo EAI_AGAIN`** for your Upstash host, DNS/network is failing (offline, VPN, or flaky DNS). Either fix connectivity or run **Redis locally** and set `REDIS_URL=redis://127.0.0.1:6379` in `.env` (the API still starts; Redis connects on first use).

## 4. Google Gemini

Create an API key in [Google AI Studio](https://aistudio.google.com/apikey) and set:

```env
GEMINI_API_KEY=your-key
```

Optional model override (default `gemini-2.0-flash`):

```env
GEMINI_MODEL=gemini-1.5-flash
```

If you see “model not found”, try `gemini-1.5-flash` or check [available models](https://ai.google.dev/gemini-api/docs/models/gemini).

## 5. Environment file

Copy `apps/backend/.env.example` to `apps/backend/.env` and fill secrets. `.env` is gitignored.

## 6. Migrations & seed

From repo root:

```bash
pnpm --filter backend migrate
pnpm --filter backend seed
```

**Re-running `migrate` on an existing DB** replays every `.sql` file from scratch; `001_initial_schema.sql` will fail (e.g. enum already exists). For a DB that was created earlier but is missing newer columns (e.g. `height_cm` on `users`), apply the idempotent patch:

```bash
pnpm --filter backend migrate:health
```

**If a migration failed partway** (e.g. an index error left the DB half-created), PostgreSQL may have committed earlier statements. The simplest fix is to drop and recreate the database, then run migrate again:

```sql
DROP DATABASE IF EXISTS nexus;
CREATE DATABASE nexus;
```

(Connect as a superuser, e.g. `postgres`, not inside `nexus`.)

## 7. Run API

```bash
pnpm --filter backend dev
```

## 8. Mobile app pointing at this machine

Set the backend base URL in **`apps/mobile/app.json`** → `expo.extra.EXPO_PUBLIC_API_URL`.

- **Physical phone (same Wi‑Fi as the PC):** use the PC’s LAN IP, e.g. `http://192.168.100.120:3000` (update the IP if DHCP changes).
- **Android emulator on the same PC:** use `http://10.0.2.2:3000` instead of `localhost`.
- **iOS Simulator:** `http://localhost:3000` usually works.

**Windows:** allow inbound TCP **3000** on Private networks (Windows Defender Firewall) so the phone can reach the API.

Restart Metro / reload the dev client after changing `app.json`.
