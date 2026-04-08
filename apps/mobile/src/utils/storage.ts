// Try to load MMKV — if it fails use in-memory Map fallback
// The in-memory fallback loses data on app restart but prevents crashes
// A proper EAS build with all native modules linked will use MMKV correctly

type StorageValue = string | boolean | number;

class SafeStorage {
  private mem: Map<string, string> = new Map();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private store: any = null;

  constructor(id = "default") {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { MMKV } = require("react-native-mmkv");
      this.store = new MMKV({ id });
    } catch {
      // MMKV not available — use in-memory Map
      // This happens in dev builds before native rebuild
      this.store = null;
    }
  }

  set(key: string, value: StorageValue): void {
    const str = typeof value === "string" ? value : JSON.stringify(value);
    if (this.store) {
      try {
        this.store.set(key, str);
        return;
      } catch {
        /* fall through to memory */
      }
    }
    this.mem.set(key, str);
  }

  getString(key: string): string | undefined {
    if (this.store) {
      try {
        return this.store.getString(key);
      } catch {
        /* fall through */
      }
    }
    return this.mem.get(key);
  }

  getBoolean(key: string): boolean | undefined {
    if (this.store) {
      try {
        return this.store.getBoolean(key);
      } catch {
        /* fall through */
      }
    }
    const v = this.mem.get(key);
    if (v === undefined) return undefined;
    return v === "true" || v === "1";
  }

  getNumber(key: string): number | undefined {
    if (this.store) {
      try {
        return this.store.getNumber(key);
      } catch {
        /* fall through */
      }
    }
    const v = this.mem.get(key);
    return v !== undefined ? parseFloat(v) : undefined;
  }

  delete(key: string): void {
    if (this.store) {
      try {
        this.store.delete(key);
        return;
      } catch {
        /* fall through */
      }
    }
    this.mem.delete(key);
  }

  getAllKeys(): string[] {
    if (this.store) {
      try {
        return this.store.getAllKeys();
      } catch {
        /* fall through */
      }
    }
    return Array.from(this.mem.keys());
  }

  contains(key: string): boolean {
    if (this.store) {
      try {
        return this.store.contains(key);
      } catch {
        /* fall through */
      }
    }
    return this.mem.has(key);
  }
}

// Singleton instances — reuse across the app
const instances: Record<string, SafeStorage> = {};

export function createStorage(id = "default"): SafeStorage {
  if (!instances[id]) {
    instances[id] = new SafeStorage(id);
  }
  return instances[id];
}

export const defaultStorage = createStorage("default");
