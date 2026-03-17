import axios from "axios";
import { gzip } from "pako";
import { getPendingRecords, markFailed, markSynced, _getStorageInstance } from "./queue";

const BATCH_SIZE = 50;
const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_MS = [30_000, 120_000, 480_000, 1_920_000];

let running = false;
let retryTimeout: ReturnType<typeof setTimeout> | null = null;

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export async function triggerSync(): Promise<void> {
  if (running) return;
  if (retryTimeout) {
    clearTimeout(retryTimeout);
    retryTimeout = null;
  }
  running = true;
  try {
    await drainQueue();
  } finally {
    running = false;
  }
}

async function drainQueue(): Promise<void> {
  const all = getPendingRecords().filter(
    (r) => !r.synced && r.attempts < MAX_ATTEMPTS,
  );
  if (!all.length) return;

  const client = axios.create({
    baseURL: API_BASE,
  });

  const batches: typeof all[] = [];
  for (let i = 0; i < all.length; i += BATCH_SIZE) {
    batches.push(all.slice(i, i + BATCH_SIZE));
  }

  for (const batch of batches) {
    const payload = {
      records: batch.map((r) => ({
        id: r.id,
        type: r.type,
        payload: r.payload,
      })),
    };

    const body = gzip(JSON.stringify(payload));

    try {
      const res = await client.post("/ingest/batch", body, {
        headers: {
          "Content-Type": "application/json",
          "Content-Encoding": "gzip",
        },
      });
      const results: { id: string; status: string }[] =
        res.data?.results ?? [];
      for (const r of results) {
        if (r.status === "inserted" || r.status === "duplicate") {
          markSynced(r.id);
        } else {
          markFailed(r.id, "Server reported failure");
        }
      }
    } catch (err: any) {
      const message =
        err?.message ?? "Network error during sync";
      for (const r of batch) {
        markFailed(r.id, message);
      }
      scheduleRetry();
      break;
    }
  }
}

function scheduleRetry() {
  const pending = getPendingRecords();
  if (!pending.length) return;
  const maxAttempts = pending.reduce(
    (max, r) => Math.max(max, r.attempts),
    0,
  );
  const delay =
    RETRY_DELAYS_MS[Math.min(maxAttempts, RETRY_DELAYS_MS.length - 1)];

  if (retryTimeout) clearTimeout(retryTimeout);
  retryTimeout = setTimeout(() => {
    void triggerSync();
  }, delay);
}

export function _getLastSyncAt(): string | null {
  const storage = _getStorageInstance();
  return storage.getString("sync:lastSyncAt") ?? null;
}

