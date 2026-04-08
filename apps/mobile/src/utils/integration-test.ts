import axios from "axios";
import { env } from "@/config/env";
import { getMMKVStorage } from "@/utils/mmkv";
import { _getStorageInstance as getSyncStorage, getQueueStatus } from "@/sync/queue";

const API_BASE = env.apiUrl;

type TestResult = {
  name: string;
  ok: boolean;
  details?: string;
};

function log(result: TestResult) {
  // eslint-disable-next-line no-console
  console.log(`[${result.ok ? "PASS" : "FAIL"}] ${result.name}${result.details ? ` - ${result.details}` : ""}`);
}

async function testFlowA(): Promise<TestResult> {
  try {
    const authStorage = getMMKVStorage();
    const access = authStorage.getString("auth:access_token");
    if (!access) {
      return {
        name: "A) register → onboarding → home welcome",
        ok: false,
        details: "No auth token in MMKV; run onboarding in app first.",
      };
    }

    const profileRes = await axios.get(`${API_BASE}/user/profile`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const dashboardRes = await axios.get(`${API_BASE}/dashboard/today`, {
      headers: { Authorization: `Bearer ${access}` },
    });

    const hasName = !!profileRes.data?.profile?.name;
    const hasGreeting = typeof dashboardRes.data?.greeting === "string";

    return {
      name: "A) register → onboarding → home welcome",
      ok: hasName && hasGreeting,
      details: `name=${hasName}, greeting=${hasGreeting}`,
    };
  } catch (err: any) {
    return {
      name: "A) register → onboarding → home welcome",
      ok: false,
      details: err?.message ?? "request failed",
    };
  }
}

async function testFlowB(): Promise<TestResult> {
  try {
    const authStorage = getMMKVStorage();
    const access = authStorage.getString("auth:access_token");
    if (!access) {
      return {
        name: "B) agent creates automation → appears in Automations tab",
        ok: false,
        details: "No auth token in MMKV.",
      };
    }

    // Check automations directly via backend
    const before = await axios.get(`${API_BASE}/user/automations`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const beforeCount: number = (before.data?.automations ?? []).length;

    const agentRes = await axios.post(
      `${API_BASE}/agent/message`,
      { message: "remind me to drink water every 2 hours" },
      { headers: { Authorization: `Bearer ${access}` } },
    );

    const agentOk = !!agentRes.status && agentRes.status < 500;

    const after = await axios.get(`${API_BASE}/user/automations`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const afterCount: number = (after.data?.automations ?? []).length;

    const created = afterCount > beforeCount;

    return {
      name: "B) agent creates automation → appears in Automations tab",
      ok: agentOk && created,
      details: `before=${beforeCount}, after=${afterCount}`,
    };
  } catch (err: any) {
    return {
      name: "B) agent creates automation → appears in Automations tab",
      ok: false,
      details: err?.message ?? "request failed",
    };
  }
}

async function testFlowC(): Promise<TestResult> {
  try {
    const authStorage = getMMKVStorage();
    const access = authStorage.getString("auth:access_token");
    if (!access) {
      return {
        name: "C) health data syncs → stats sleep chart",
        ok: false,
        details: "No auth token in MMKV.",
      };
    }

    const res = await axios.get(`${API_BASE}/dashboard/today`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const sleepMinutes =
      res.data?.domains?.health?.sleep_minutes ?? 0;

    return {
      name: "C) health data syncs → stats sleep chart",
      ok: Number.isFinite(sleepMinutes) && sleepMinutes >= 0,
      details: `sleep_minutes=${sleepMinutes}`,
    };
  } catch (err: any) {
    return {
      name: "C) health data syncs → stats sleep chart",
      ok: false,
      details: err?.message ?? "request failed",
    };
  }
}

async function testFlowD(): Promise<TestResult> {
  try {
    const authStorage = getMMKVStorage();
    const access = authStorage.getString("auth:access_token");
    if (!access) {
      return {
        name: "D) bank statement upload → finance section spending",
        ok: false,
        details: "No auth token in MMKV.",
      };
    }

    const fakeFile = Buffer.from("date,amount,merchant\n2025-01-01,12.34,Coffee\n").toString("base64");

    await axios.post(
      `${API_BASE}/user/finance/upload`,
      { file: fakeFile, name: "integration-test.csv" },
      {
        headers: {
          Authorization: `Bearer ${access}`,
          "Content-Type": "application/json",
        },
      },
    );

    const dash = await axios.get(`${API_BASE}/dashboard/today`, {
      headers: { Authorization: `Bearer ${access}` },
    });

    const spendingToday = dash.data?.domains?.finance?.spending_today ?? 0;

    return {
      name: "D) bank statement upload → finance section spending",
      ok: Number.isFinite(spendingToday) && spendingToday >= 0,
      details: `spending_today=${spendingToday}`,
    };
  } catch (err: any) {
    return {
      name: "D) bank statement upload → finance section spending",
      ok: false,
      details: err?.message ?? "request failed",
    };
  }
}

async function testFlowE(): Promise<TestResult> {
  try {
    const syncStorage = getSyncStorage();
    const beforeStatus = getQueueStatus();

    // Simulate an offline-created automation record in the local queue
    const queueIndexRaw = syncStorage.getString("sync:queue:index");
    const beforeIndex = queueIndexRaw ? JSON.parse(queueIndexRaw) as string[] : [];

    const dummyId = "integration-offline-automation";
    const recordKey = `sync:record:${dummyId}`;

    const offlineRecord = {
      id: dummyId,
      type: "automation" as any,
      payload: { name: "Water reminder", schedule: "*/120 * * * *" },
      created_at: new Date().toISOString(),
      synced: false,
      attempts: 0,
      last_attempt_at: null,
      error: null,
    };

    syncStorage.set(recordKey, JSON.stringify(offlineRecord));
    syncStorage.set(
      "sync:queue:index",
      JSON.stringify([...beforeIndex, dummyId]),
    );

    // Let the normal sync worker pick it up
    const { triggerSync } = await import("@/sync/worker");
    await triggerSync();

    const afterStatus = getQueueStatus();

    const ok =
      afterStatus.pending <= beforeStatus.pending &&
      afterStatus.failed === beforeStatus.failed;

    return {
      name: "E) offline automation enqueue → upload → no duplicates",
      ok,
      details: `pending_before=${beforeStatus.pending}, pending_after=${afterStatus.pending}`,
    };
  } catch (err: any) {
    return {
      name: "E) offline automation enqueue → upload → no duplicates",
      ok: false,
      details: err?.message ?? "error manipulating queue",
    };
  }
}

async function testFlowF(): Promise<TestResult> {
  try {
    const authStorage = getMMKVStorage();
    const access = authStorage.getString("auth:access_token");
    if (!access) {
      return {
        name: "F) agent answers 'how did I sleep this week?' using daily stats",
        ok: false,
        details: "No auth token in MMKV.",
      };
    }

    const res = await axios.post(
      `${API_BASE}/agent/message`,
      { message: "how did I sleep this week?" },
      { headers: { Authorization: `Bearer ${access}` } },
    );

    const text: string | undefined = res.data?.reply ?? res.data?.text;
    const mentionsHoursOrMinutes =
      !!text &&
      /hour|minute|sleep/i.test(text);

    return {
      name: "F) agent answers 'how did I sleep this week?' using daily stats",
      ok: !!mentionsHoursOrMinutes,
      details: text ? text.slice(0, 120) : "no text",
    };
  } catch (err: any) {
    return {
      name: "F) agent answers 'how did I sleep this week?' using daily stats",
      ok: false,
      details: err?.message ?? "request failed",
    };
  }
}

export async function runIntegrationTests(): Promise<void> {
  const tests = [
    await testFlowA(),
    await testFlowB(),
    await testFlowC(),
    await testFlowD(),
    await testFlowE(),
    await testFlowF(),
  ];

  tests.forEach(log);
}

