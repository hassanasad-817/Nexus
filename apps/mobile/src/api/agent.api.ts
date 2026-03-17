import type { AgentMessage } from "@nexus/shared-types";

export interface AgentEvent {
  type: "text" | "tool_start" | "tool_done" | "done" | "error";
  data: any;
}

export async function sendMessage(
  message: string,
  accessToken: string | null,
  onEvent: (event: AgentEvent) => void,
): Promise<() => void> {
  const controller = new AbortController();
  const signal = controller.signal;

  const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

  (async () => {
    try {
      const res = await fetch(`${API_BASE}/agent/message`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ message }),
        signal,
      });

      if (!res.body) {
        onEvent({ type: "error", data: { error: "No response body" } });
        onEvent({ type: "done", data: {} });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let index: number;
        while ((index = buffer.indexOf("\n\n")) !== -1) {
          const rawEvent = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 2);
          if (!rawEvent) continue;

          const lines = rawEvent.split("\n");
          let type: string | null = null;
          let dataStr = "";
          for (const line of lines) {
            if (line.startsWith("event:")) {
              type = line.replace("event:", "").trim();
            } else if (line.startsWith("data:")) {
              dataStr += line.replace("data:", "").trim();
            }
          }

          if (!type) continue;
          try {
            const parsed = dataStr ? JSON.parse(dataStr) : {};
            if (
              type === "text" ||
              type === "tool_start" ||
              type === "tool_done" ||
              type === "done" ||
              type === "error"
            ) {
              onEvent({ type, data: parsed });
            }
          } catch {
            // ignore bad JSON
          }
        }
      }
    } catch (err: any) {
      if (signal.aborted) return;
      onEvent({
        type: "error",
        data: { error: err?.message ?? "Network error" },
      });
      onEvent({ type: "done", data: {} });
    }
  })();

  return () => controller.abort();
}

