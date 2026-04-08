import { createStorage } from "./storage";

type MMKVOptions = { id?: string };

type MMKVLike = {
  getString: (key: string) => string | null;
  set: (key: string, value: unknown) => void;
  delete: (key: string) => void;
  getBoolean: (key: string) => boolean | null;
};

const cache = new Map<string, MMKVLike>();

function wrapStorage(s: ReturnType<typeof createStorage>): MMKVLike {
  return {
    getString(key: string) {
      const v = s.getString(key);
      if (v === undefined) return null;
      return v;
    },
    set(key: string, value: unknown) {
      if (typeof value === "boolean") {
        s.set(key, value);
      } else if (typeof value === "string") {
        s.set(key, value);
      } else if (typeof value === "number") {
        s.set(key, value);
      } else {
        s.set(key, JSON.stringify(value));
      }
    },
    delete(key: string) {
      s.delete(key);
    },
    getBoolean(key: string) {
      const v = s.getBoolean(key);
      if (v === undefined) return null;
      return v;
    },
  };
}

export function getMMKVStorage(options?: MMKVOptions): MMKVLike {
  const id = options?.id ?? "default";
  let w = cache.get(id);
  if (!w) {
    w = wrapStorage(createStorage(id));
    cache.set(id, w);
  }
  return w;
}
