import { create } from "zustand";
import type { AgentMessage } from "@nexus/shared-types";
import axios from "axios";

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export interface ChatState {
  messages: AgentMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  currentStreamText: string;
  toolsInProgress: string[];
  cursor: string | null;
  hasMore: boolean;

  addMessage: (msg: AgentMessage) => void;
  startStreaming: () => void;
  appendStreamDelta: (delta: string) => void;
  finishStreaming: () => void;
  setToolInProgress: (label: string) => void;
  clearToolInProgress: (label: string) => void;
  loadHistory: (append?: boolean) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isLoading: false,
  isStreaming: false,
  currentStreamText: "",
  toolsInProgress: [],
  cursor: null,
  hasMore: true,

  addMessage(msg) {
    set((s) => ({ messages: [...s.messages, msg] }));
  },

  startStreaming() {
    set({ isStreaming: true, currentStreamText: "" });
  },

  appendStreamDelta(delta) {
    set((s) => ({ currentStreamText: s.currentStreamText + delta }));
  },

  finishStreaming() {
    const text = get().currentStreamText.trim();
    if (text) {
      set((s) => ({
        messages: [...s.messages, { role: "assistant", content: text }],
      }));
    }
    set({ isStreaming: false, currentStreamText: "" });
  },

  setToolInProgress(label) {
    set((s) => ({
      toolsInProgress: s.toolsInProgress.includes(label)
        ? s.toolsInProgress
        : [...s.toolsInProgress, label],
    }));
  },

  clearToolInProgress(label) {
    set((s) => ({
      toolsInProgress: s.toolsInProgress.filter((t) => t !== label),
    }));
  },

  async loadHistory(append = false) {
    const { cursor, hasMore, isLoading } = get();
    if (!hasMore || isLoading) return;

    set({ isLoading: true });
    try {
      const params: any = { limit: 30 };
      if (append && cursor) params.cursor = cursor;
      const res = await axios.get(`${API_BASE}/agent/history`, { params });
      const { messages, has_more, next_cursor } = res.data as {
        messages: { role: string; content: string }[];
        has_more: boolean;
        next_cursor: string | null;
      };

      const mapped: AgentMessage[] = messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      }));

      set((s) => ({
        messages: append ? [...mapped, ...s.messages] : mapped,
        hasMore: has_more,
        cursor: next_cursor,
      }));
    } finally {
      set({ isLoading: false });
    }
  },
}));

