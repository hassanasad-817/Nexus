import Constants from "expo-constants";

type EnvConfig = {
  apiUrl: string;
  env: string;
};

/** Read `extra` from every manifest shape (dev client, Expo Go, classic manifest). */
function readExtra(): Record<string, unknown> {
  const c = Constants as {
    expoConfig?: { extra?: Record<string, unknown> };
    manifest?: { extra?: Record<string, unknown> } | null;
    manifest2?: { extra?: Record<string, unknown>; expoClient?: { extra?: Record<string, unknown> } };
  };
  const m2 = c.manifest2 as Record<string, unknown> | undefined;
  return (
    c.expoConfig?.extra ??
    c.manifest?.extra ??
    (m2?.expoClient as { extra?: Record<string, unknown> } | undefined)?.extra ??
    (m2?.extra as Record<string, unknown> | undefined) ??
    {}
  );
}

function readEnv(): EnvConfig {
  const extra = readExtra();
  // Metro inlines EXPO_PUBLIC_* from apps/mobile/.env — prefer over embedded manifest (dev client can be stale).
  const fromEnv =
    typeof process !== "undefined" ? (process.env.EXPO_PUBLIC_API_URL as string | undefined) : undefined;
  const fromExtra = extra.EXPO_PUBLIC_API_URL as string | undefined;
  const apiUrl = (fromEnv || fromExtra || "http://localhost:3000").replace(/\/$/, "");

  const nodeEnv =
    (typeof process !== "undefined" ? (process.env.EXPO_PUBLIC_NODE_ENV as string | undefined) : undefined) ??
    (extra.EXPO_PUBLIC_NODE_ENV as string | undefined) ??
    "development";

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log("[nexus] API URL:", apiUrl);
  }

  return {
    apiUrl,
    env: nodeEnv,
  };
}

export const env = readEnv();
