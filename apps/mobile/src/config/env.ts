import Constants from "expo-constants";

type EnvConfig = {
  apiUrl: string;
  env: string;
};

function readEnv(): EnvConfig {
  const manifest = Constants.expoConfig ?? (Constants.manifest as any) ?? {};
  const extra = manifest?.extra ?? {};

  const apiUrl: string =
    (extra.EXPO_PUBLIC_API_URL as string) ??
    (process.env.EXPO_PUBLIC_API_URL as string) ??
    "http://localhost:3000";

  const nodeEnv =
    (extra.EXPO_PUBLIC_NODE_ENV as string) ??
    (process.env.EXPO_PUBLIC_NODE_ENV as string) ??
    "development";

  return {
    apiUrl,
    env: nodeEnv,
  };
}

export const env = readEnv();

