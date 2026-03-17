import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { getQueueStatus } from "@/sync/queue";

export function useSyncStatus() {
  const [status, setStatus] = useState(getQueueStatus());

  useEffect(() => {
    const refresh = () => setStatus(getQueueStatus());
    refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    const interval = setInterval(refresh, 30_000);
    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, []);

  return status;
}

