import uuid from "react-native-uuid";
import type { SyncRecordType, SyncRecord as SharedSyncRecord } from "@/types";
import { getMMKVStorage } from "@/utils/mmkv";

/** Lazy-load worker to avoid require cycle: queue → worker → queue */
function scheduleSync(): void {
  void import("./worker").then((m) => m.triggerSync());
}

type SyncPayload = Record<string, any>;

export type SyncRecord = SharedSyncRecord<SyncPayload>;

const storage = getMMKVStorage({ id: "sync" });

const QUEUE_INDEX_KEY = "sync:queue:index";
const DEAD_INDEX_KEY = "sync:dead:index";
const LAST_SYNC_AT_KEY = "sync:lastSyncAt";

function readJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: any): void {
  storage.set(key, JSON.stringify(value));
}

function recordKey(id: string): string {
  return `sync:record:${id}`;
}

function deadRecordKey(id: string): string {
  return `sync:dead:record:${id}`;
}

export function enqueue(type: SyncRecordType | "ios_screen_event", payload: SyncPayload): string {
  const id = uuid.v4().toString();
  const record: SyncRecord = {
    id,
    type: type as SyncRecordType,
    payload: { ...payload, id },
    created_at: new Date().toISOString(),
    synced: false,
    attempts: 0,
    last_attempt_at: null,
    error: null,
  };

  storage.set(recordKey(id), JSON.stringify(record));
  const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
  index.push(id);
  writeJson(QUEUE_INDEX_KEY, index);

  // fire-and-forget
  setTimeout(() => {
    scheduleSync();
  }, 0);

  return id;
}

export function getPendingRecords(): SyncRecord[] {
  const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
  const records: SyncRecord[] = [];
  for (const id of index) {
    const raw = storage.getString(recordKey(id));
    if (!raw) continue;
    try {
      const rec = JSON.parse(raw) as SyncRecord;
      if (!rec.synced) {
        records.push(rec);
      }
    } catch {
      // ignore bad record
    }
  }
  return records;
}

export function getDeadLetterRecords(): SyncRecord[] {
  const index = readJson<string[]>(DEAD_INDEX_KEY, []);
  const records: SyncRecord[] = [];
  for (const id of index) {
    const raw = storage.getString(deadRecordKey(id));
    if (!raw) continue;
    try {
      records.push(JSON.parse(raw) as SyncRecord);
    } catch {
      // ignore
    }
  }
  return records;
}

export function getQueueStatus(): {
  pending: number;
  failed: number;
  lastSyncAt: string | null;
} {
  const pending = getPendingRecords().length;
  const failed = getDeadLetterRecords().length;
  const lastSyncAt = storage.getString(LAST_SYNC_AT_KEY) ?? null;
  return { pending, failed, lastSyncAt };
}

export function markSynced(id: string): void {
  const raw = storage.getString(recordKey(id));
  if (!raw) return;
  try {
    const rec = JSON.parse(raw) as SyncRecord;
    rec.synced = true;
    rec.last_attempt_at = new Date().toISOString();
    storage.set(recordKey(id), JSON.stringify(rec));
  } catch {
    // ignore
  }

  const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
  const filtered = index.filter((x) => x !== id);
  writeJson(QUEUE_INDEX_KEY, filtered);
  storage.delete(recordKey(id));

  storage.set(LAST_SYNC_AT_KEY, new Date().toISOString());
}

export function markFailed(id: string, error: string): void {
  const raw = storage.getString(recordKey(id));
  if (!raw) return;
  let rec: SyncRecord;
  try {
    rec = JSON.parse(raw) as SyncRecord;
  } catch {
    return;
  }
  rec.attempts += 1;
  rec.error = error;
  rec.last_attempt_at = new Date().toISOString();

  if (rec.attempts >= 5) {
    const deadIndex = readJson<string[]>(DEAD_INDEX_KEY, []);
    deadIndex.push(id);
    writeJson(DEAD_INDEX_KEY, deadIndex);
    storage.set(deadRecordKey(id), JSON.stringify(rec));

    const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
    const filtered = index.filter((x) => x !== id);
    writeJson(QUEUE_INDEX_KEY, filtered);
    storage.delete(recordKey(id));
  } else {
    storage.set(recordKey(id), JSON.stringify(rec));
  }
}

export function retryDeadLetter(id: string): void {
  const raw = storage.getString(deadRecordKey(id));
  if (!raw) return;
  let rec: SyncRecord;
  try {
    rec = JSON.parse(raw) as SyncRecord;
  } catch {
    return;
  }
  rec.synced = false;
  rec.attempts = 0;
  rec.error = null;
  rec.last_attempt_at = null;

  storage.set(recordKey(id), JSON.stringify(rec));
  const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
  index.push(id);
  writeJson(QUEUE_INDEX_KEY, index);

  const deadIndex = readJson<string[]>(DEAD_INDEX_KEY, []);
  writeJson(
    DEAD_INDEX_KEY,
    deadIndex.filter((x) => x !== id),
  );
  storage.delete(deadRecordKey(id));

  setTimeout(() => {
    scheduleSync();
  }, 0);
}

export function clearSynced(): void {
  const index = readJson<string[]>(QUEUE_INDEX_KEY, []);
  const remaining: string[] = [];
  for (const id of index) {
    const raw = storage.getString(recordKey(id));
    if (!raw) continue;
    try {
      const rec = JSON.parse(raw) as SyncRecord;
      if (rec.synced) {
        storage.delete(recordKey(id));
      } else {
        remaining.push(id);
      }
    } catch {
      // drop bad record
    }
  }
  writeJson(QUEUE_INDEX_KEY, remaining);
}

export function _getStorageInstance() {
  return storage;
}

