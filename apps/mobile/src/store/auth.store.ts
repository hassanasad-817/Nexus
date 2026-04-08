import { create } from "zustand";
import axios from "axios";
import { getMMKVStorage } from "@/utils/mmkv";
import { env } from "@/config/env";

const storage = getMMKVStorage();

const ACCESS_KEY = "auth:access_token";
const REFRESH_KEY = "auth:refresh_token";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  timezone: string;
  locale: string;
  subscription_tier: string;
  active_domain: string;
  /** When the API sends multiple domains; otherwise derived from `active_domain`. */
  active_domains?: string[];
}

const USER_ID_STORAGE_KEY = "auth:user_id";

function withActiveDomains(user: AuthUser): AuthUser {
  const active_domains =
    user.active_domains?.length && user.active_domains.length > 0
      ? user.active_domains
      : user.active_domain
        ? [user.active_domain]
        : [];
  return { ...user, active_domains };
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshTokenAction: () => Promise<boolean>;
  loadFromStorage: () => Promise<void>;
}

const API_BASE = env.apiUrl;

function formatAuthError(e: unknown, fallback: string): string {
  const err = e as {
    response?: { data?: { error?: string; fields?: Record<string, string> } };
    code?: string;
    message?: string;
  };
  const data = err?.response?.data;
  if (data?.fields && typeof data.fields === "object") {
    const parts = Object.entries(data.fields).map(([k, v]) => `${k}: ${v}`);
    if (parts.length) return `${data.error ?? "Validation failed"} — ${parts.join("; ")}`;
  }
  if (data?.error) return data.error;
  if (err?.code === "ERR_NETWORK" || err?.message === "Network Error") {
    return "Cannot reach API. Use your PC LAN IP in app.json → expo.extra.EXPO_PUBLIC_API_URL (not localhost on a phone).";
  }
  return err?.message ?? fallback;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  async login(email, password) {
    try {
      // Do not toggle global isLoading — root _layout uses it as app bootstrap only.
      set({ error: null });
      const res = await axios.post(`${API_BASE}/auth/login`, { email, password });
      const { accessToken, refreshToken, user } = res.data.data;
      const normalized = withActiveDomains(user as AuthUser);
      storage.set(ACCESS_KEY, accessToken);
      storage.set(REFRESH_KEY, refreshToken);
      storage.set(USER_ID_STORAGE_KEY, normalized.id);
      set({
        user: normalized,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (e: unknown) {
      set({
        error: formatAuthError(e, "Failed to sign in"),
        isAuthenticated: false,
      });
      return false;
    }
  },

  async register(name, email, password) {
    try {
      set({ error: null });
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
      const locale = "en";
      const res = await axios.post(`${API_BASE}/auth/register`, {
        name,
        email,
        password,
        timezone,
        locale,
      });
      const { accessToken, refreshToken, user } = res.data.data;
      const normalized = withActiveDomains(user as AuthUser);
      storage.set(ACCESS_KEY, accessToken);
      storage.set(REFRESH_KEY, refreshToken);
      storage.set(USER_ID_STORAGE_KEY, normalized.id);
      set({
        user: normalized,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (e: unknown) {
      set({
        error: formatAuthError(e, "Failed to register"),
        isAuthenticated: false,
      });
      return false;
    }
  },

  async logout() {
    storage.delete(ACCESS_KEY);
    storage.delete(REFRESH_KEY);
    storage.delete(USER_ID_STORAGE_KEY);
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      error: null,
    });
  },

  async refreshTokenAction() {
    const refreshToken = storage.getString(REFRESH_KEY);
    if (!refreshToken) return false;
    try {
      const res = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
      const { accessToken: newAccess, refreshToken: newRefresh, user } = res.data.data;
      const normalized = withActiveDomains(user as AuthUser);
      storage.set(ACCESS_KEY, newAccess);
      storage.set(REFRESH_KEY, newRefresh);
      storage.set(USER_ID_STORAGE_KEY, normalized.id);
      set({
        user: normalized,
        accessToken: newAccess,
        refreshToken: newRefresh,
        isAuthenticated: true,
        error: null,
      });
      return true;
    } catch {
      await get().logout();
      return false;
    }
  },

  async loadFromStorage() {
    try {
      const accessToken = storage.getString(ACCESS_KEY) ?? null;
      const refreshToken = storage.getString(REFRESH_KEY) ?? null;
      if (!accessToken && !refreshToken) {
        set({ isLoading: false, isAuthenticated: false });
        return;
      }
      set({ accessToken, refreshToken });
      await get().refreshTokenAction();
    } finally {
      set({ isLoading: false });
    }
  },
}));

