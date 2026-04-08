import axios from "axios";
import { getMMKVStorage } from "@/utils/mmkv";
import { env } from "@/config/env";

const storage = getMMKVStorage();
const ACCESS_KEY = "auth:access_token";

const API_BASE = env.apiUrl;

/** Shared API client: base URL + Bearer token from MMKV (same keys as auth store). */
export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = storage.getString(ACCESS_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default apiClient;
