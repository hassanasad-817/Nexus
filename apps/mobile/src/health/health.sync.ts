import { Platform } from "react-native";
import { useAuthStore } from "@/store/auth.store";
import { enqueue } from "@/sync/queue";
import { triggerSync } from "@/sync/worker";
import { getMMKVStorage } from "@/utils/mmkv";
import type { Platform as NexusPlatform } from "@/types";

function todayRangeUtc(): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date(end);
  start.setUTCHours(0, 0, 0, 0);
  return { start, end };
}

function last48hRangeUtc(): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date(end.getTime() - 48 * 60 * 60 * 1000);
  return { start, end };
}

/**
 * Pulls step / sleep aggregates from Health Connect or HealthKit and enqueues ingest records.
 */
export async function syncHealthData(): Promise<void> {
  const userId =
    useAuthStore.getState().user?.id ??
    (await import("@/utils/mmkv")).getMMKVStorage().getString("auth:user_id");
  if (!userId) return;

  const platform: NexusPlatform = Platform.OS === "ios" ? "ios" : "android";

  try {
    if (Platform.OS === "android") {
      const hc = await import("react-native-health-connect");
      const { start, end } = todayRangeUtc();

      const stepsAgg = await hc.aggregateRecord({
        recordType: "Steps",
        timeRangeFilter: {
          operator: "between",
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        },
      });

      const totalSteps =
        stepsAgg && "COUNT_TOTAL" in stepsAgg
          ? Math.round((stepsAgg as { COUNT_TOTAL: number }).COUNT_TOTAL)
          : 0;

      const { start: s48, end: e48 } = last48hRangeUtc();
      const sleepRes = await hc.readRecords("SleepSession", {
        timeRangeFilter: {
          operator: "between",
          startTime: s48.toISOString(),
          endTime: e48.toISOString(),
        },
        ascendingOrder: false,
        pageSize: 25,
      });

      enqueue("device_telemetry", {
        user_id: userId,
        platform,
        screen_on_minutes: 0,
        battery_level_start: null,
        battery_level_end: null,
        recorded_at: new Date().toISOString(),
        step_count: totalSteps,
      });

      const sessions = [...(sleepRes.records ?? [])].sort(
        (a, b) =>
          new Date(b.endTime).getTime() - new Date(a.endTime).getTime(),
      );
      const latest = sessions[0];
      if (latest?.startTime && latest?.endTime) {
        enqueue("activity_session", {
          user_id: userId,
          session_type: "sleep",
          source: "health_connect",
          started_at: latest.startTime,
          ended_at: latest.endTime,
          metadata: { from: "health.sync" },
        });
      }
    } else if (Platform.OS === "ios") {
      const AppleHealthKit = (await import("react-native-health")).default;
      const { start, end } = todayRangeUtc();

      const stepTotal = await new Promise<number>((resolve) => {
        AppleHealthKit.getStepCount(
          {
            startDate: start.toISOString(),
            endDate: end.toISOString(),
          },
          (err: string, results: { value?: number }) => {
            if (err) resolve(0);
            else resolve(Math.round(results?.value ?? 0));
          },
        );
      });

      const sleepSegments = await new Promise<
        Array<{ startDate: string; endDate: string; value?: number }>
      >((resolve) => {
        const { start: s48, end: e48 } = last48hRangeUtc();
        AppleHealthKit.getSleepSamples(
          {
            startDate: s48.toISOString(),
            endDate: e48.toISOString(),
          },
          (err: string, results: Array<{ startDate: string; endDate: string }>) => {
            if (err) resolve([]);
            else resolve(results ?? []);
          },
        );
      });

      let sleepStart = "";
      let sleepEnd = "";
      let maxDur = 0;
      for (const seg of sleepSegments) {
        const a = new Date(seg.startDate).getTime();
        const b = new Date(seg.endDate).getTime();
        const d = b - a;
        if (d > maxDur) {
          maxDur = d;
          sleepStart = seg.startDate;
          sleepEnd = seg.endDate;
        }
      }

      enqueue("device_telemetry", {
        user_id: userId,
        platform,
        screen_on_minutes: 0,
        battery_level_start: null,
        battery_level_end: null,
        recorded_at: new Date().toISOString(),
        step_count: stepTotal,
      });

      if (sleepStart && sleepEnd) {
        enqueue("activity_session", {
          user_id: userId,
          session_type: "sleep",
          source: "healthkit",
          started_at: sleepStart,
          ended_at: sleepEnd,
          metadata: { from: "health.sync" },
        });
      }
    }
  } catch (e) {
    console.warn("[health] syncHealthData", e);
  }

  getMMKVStorage().set("health:last_sync", new Date().toISOString());
  await triggerSync();
}
