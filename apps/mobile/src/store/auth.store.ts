import { create } from "zustand";
import axios from "axios";
import { MMKV } from "react-native-mmkv";

const storage = new MMKV();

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

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  async login(email, password) {
    try {
      set({ isLoading: true, error: null });
      const res = await axios.post(`${API_BASE}/auth/login`, { email, password });
      const { accessToken, refreshToken, user } = res.data.data;
      storage.set(ACCESS_KEY, accessToken);
      storage.set(REFRESH_KEY, refreshToken);
      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (e: any) {
      set({
        error: e?.response?.data?.error ?? "Failed to sign in",
        isLoading: false,
        isAuthenticated: false,
      });
      return false;
    }
  },

  async register(name, email, password) {
    try {
      set({ isLoading: true, error: null });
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
      storage.set(ACCESS_KEY, accessToken);
      storage.set(REFRESH_KEY, refreshToken);
      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (e: any) {
      set({
        error: e?.response?.data?.error ?? "Failed to register",
        isLoading: false,
        isAuthenticated: false,
      });
      return false;
    }
  },

  async logout() {
    storage.delete(ACCESS_KEY);
    storage.delete(REFRESH_KEY);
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
      storage.set(ACCESS_KEY, newAccess);
      storage.set(REFRESH_KEY, newRefresh);
      set({
        user,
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

