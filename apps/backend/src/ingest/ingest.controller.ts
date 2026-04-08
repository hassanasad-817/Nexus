import { Router, Request, Response } from "express";
import express from "express";
import zlib from "zlib";
import { z } from "zod";
import { pg } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import type { SyncRecordType } from "@/types";

const router = Router();

const recordSchema = z.object({
  id: z.string().min(1),
  type: z.custom<SyncRecordType>(),
  payload: z.record(z.any()),
});

const batchSchema = z.object({
  records: z.array(recordSchema).min(1),
});

type BatchRecord = z.infer<typeof recordSchema>;

async function upsertDailyStat(
  userId: string,
  statDate: string,
  field: string,
  delta: number,
): Promise<void> {
  if (!Number.isFinite(delta) || delta === 0) return;

  await pg.query(
    `
    INSERT INTO user_daily_stats (user_id, stat_date, stats)
    VALUES ($1, $2, jsonb_build_object($3, $4))
    ON CONFLICT (user_id, stat_date) DO UPDATE
    SET stats = user_daily_stats.stats
              || jsonb_build_object(
                   $3,
                   COALESCE((user_daily_stats.stats->>$3)::numeric, 0) + $4::numeric
                 ),
        updated_at = NOW()
    `,
    [userId, statDate, field, delta],
  );
}

async function handleActivitySession(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO activity_sessions (
      id, user_id, session_type, source, started_at, ended_at, metadata
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [
      rec.id,
      p.user_id,
      p.session_type,
      p.source,
      p.started_at,
      p.ended_at,
      p.metadata ?? {},
    ],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  const started = new Date(p.started_at);
  const ended = new Date(p.ended_at);
  const minutes = (ended.getTime() - started.getTime()) / 60000;
  const statDate = started.toISOString().slice(0, 10);
  const userId = p.user_id as string;

  let field: string | null = null;
  if (p.session_type === "sleep") field = "sleep_minutes";
  else if (p.session_type === "workout") field = "workout_minutes";
  else if (p.session_type === "deep_work") field = "deep_work_minutes";

  if (field) {
    await upsertDailyStat(userId, statDate, field, minutes);
  }

  return { status: "inserted" as const };
}

async function handleLocationVisit(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO location_visits (
      id, user_id, place_type, started_at, ended_at, latitude, longitude
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [
      rec.id,
      p.user_id,
      p.place_type,
      p.started_at,
      p.ended_at,
      p.latitude,
      p.longitude,
    ],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  return { status: "inserted" as const };
}

async function handleDeviceTelemetry(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO device_telemetry (
      id, user_id, platform, screen_on_minutes, battery_level_start,
      battery_level_end, recorded_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id, recorded_at) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [
      rec.id,
      p.user_id,
      p.platform,
      p.screen_on_minutes ?? 0,
      p.battery_level_start,
      p.battery_level_end,
      p.recorded_at,
    ],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  const statDate = new Date(p.recorded_at).toISOString().slice(0, 10);
  await upsertDailyStat(
    p.user_id,
    statDate,
    "screen_time_minutes",
    p.screen_on_minutes ?? 0,
  );

  /** Optional same-day step total from Health Connect / HealthKit sync (sets field, does not add). */
  if (
    typeof p.step_count === "number" &&
    Number.isFinite(p.step_count) &&
    p.step_count >= 0
  ) {
    await pg.query(
      `
      INSERT INTO user_daily_stats (user_id, stat_date, stats)
      VALUES ($1, $2, jsonb_build_object('step_count', to_jsonb($3::numeric)))
      ON CONFLICT (user_id, stat_date) DO UPDATE
      SET stats = user_daily_stats.stats || jsonb_build_object('step_count', to_jsonb($3::numeric)),
          updated_at = NOW()
      `,
      [p.user_id, statDate, p.step_count],
    );
  }

  return { status: "inserted" as const };
}

async function handleSpendingRecord(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO spending_records (
      id, user_id, amount_cents, category, merchant, recorded_at, is_recurring
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [rec.id, p.user_id, p.amount_cents, p.category, p.merchant, p.recorded_at, p.is_recurring ?? false],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  const statDate = new Date(p.recorded_at).toISOString().slice(0, 10);
  await upsertDailyStat(
    p.user_id,
    statDate,
    "spending_total",
    (p.amount_cents ?? 0) / 100,
  );

  return { status: "inserted" as const };
}

async function handleAppUsageSession(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO app_usage_sessions (
      id, user_id, app_bucket, package_name, started_at, ended_at, duration_minutes
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [
      rec.id,
      p.user_id,
      p.app_bucket,
      p.package_name,
      p.started_at,
      p.ended_at,
      p.duration_minutes ?? 0,
    ],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  return { status: "inserted" as const };
}

async function handleIosScreenEvent(rec: BatchRecord) {
  const p = rec.payload as any;
  const result = await pg.query(
    `
    INSERT INTO ios_screen_events (
      id, user_id, event_type, payload, recorded_at
    )
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (id) DO NOTHING
    RETURNING id, (xmax = 0) AS was_inserted
    `,
    [rec.id, p.user_id, p.event_type, p.payload ?? {}, p.recorded_at],
  );

  const row = result.rows[0];
  if (!row || !row.was_inserted) {
    return { status: "duplicate" as const };
  }

  return { status: "inserted" as const };
}

router.post(
  "/ingest/batch",
  requireAuth,
  // Accept gzipped binary payloads from the mobile client
  express.raw({ type: "*/*", limit: "5mb" }),
  (req: Request, res: Response, next) => {
    const encoding = req.headers["content-encoding"];
    if (encoding === "gzip" && Buffer.isBuffer(req.body)) {
      try {
        const json = JSON.parse(
          zlib.gunzipSync(req.body as Buffer).toString("utf8"),
        );
        // eslint-disable-next-line no-param-reassign
        (req as any).body = json;
      } catch (err) {
        res.status(400).json({
          error: "Invalid gzip JSON payload",
          code: "BAD_GZIP",
        });
        return;
      }
    }
    next();
  },
  async (req: Request, res: Response) => {
  // SECURITY: Verify req.userId is set by requireAuth middleware.
  // This must never be null/undefined at this point.
  if (!req.userId) {
    res.status(401).json({
      error: "Unauthorized — missing user context",
      code: "MISSING_USER_ID",
    });
    return;
  }

  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join(".");
      if (!fields[path]) fields[path] = issue.message;
    }
    res.status(400).json({
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      fields,
    });
    return;
  }

  const records = parsed.data.records;

  // SECURITY: Override user_id in every record with the authenticated user's ID.
  // Never trust client-supplied user_id — it must come from the JWT.
  // This ensures data cannot be inserted for other users.
  const userId = req.userId;
  for (const rec of records) {
    (rec.payload as any).user_id = userId;
  }

  let processed = 0;
  let inserted = 0;
  let duplicate = 0;
  let failed = 0;
  const results: { id: string; status: string }[] = [];

  for (const rec of records) {
    processed += 1;
    try {
      let r:
        | { status: "inserted" | "duplicate" | "failed" }
        | undefined;

      switch (rec.type) {
        case "activity_session":
          r = await handleActivitySession(rec);
          break;
        case "location_visit":
          r = await handleLocationVisit(rec);
          break;
        case "device_telemetry":
          r = await handleDeviceTelemetry(rec);
          break;
        case "spending_record":
          r = await handleSpendingRecord(rec);
          break;
        case "app_usage_session":
          r = await handleAppUsageSession(rec);
          break;
        default:
          if ((rec as any).type === "ios_screen_event") {
            r = await handleIosScreenEvent(rec);
          } else {
            r = { status: "failed" as const } as any;
          }
      }

      const result = r ?? { status: "failed" as const };

      if (result.status === "inserted") inserted += 1;
      else if (result.status === "duplicate") duplicate += 1;
      else failed += 1;

      results.push({ id: rec.id, status: result.status });
    } catch {
      failed += 1;
      results.push({ id: rec.id, status: "failed" });
    }
  }

  res.json({
    processed,
    inserted,
    duplicate,
    failed,
    results,
  });
  },
);

export const ingestRouter = router;

