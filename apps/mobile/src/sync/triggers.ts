import { AppState, AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { _getStorageInstance } from "./queue";
import { getPendingRecords } from "./queue";
import { triggerSync } from "./worker";

let safetyNetTimer: ReturnType<typeof setTimeout> | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let netInfoUnsubscribe: (() => void) | null = null;

export function onSessionClose(): void {
  void triggerSync();
}

export function onAppForeground(): void {
  const storage = _getStorageInstance();
  const last = storage.getString("sync:lastSyncAt");
  if (!last) {
    void triggerSync();
    return;
  }
  const lastDate = new Date(last).getTime();
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  if (now - lastDate > oneHour) {
    void triggerSync();
  }
}

export function onWifiConnected(): void {
  const pending = getPendingRecords().length;
  if (pending > 0) {
    void triggerSync();
  }
}

export function startSafetyNetTimer(): void {
  if (safetyNetTimer) {
    clearTimeout(safetyNetTimer);
  }
  const schedule = () => {
    const fourHours = 4 * 60 * 60 * 1000;
    const jitter = (Math.random() - 0.5) * 40 * 60 * 1000;
    const delay = fourHours + jitter;
    safetyNetTimer = setTimeout(() => {
      void triggerSync();
      schedule();
    }, delay);
  };
  schedule();
}

export function registerAppStateTrigger() {
  if (appStateSubscription) return;
  const listener = (state: AppStateStatus) => {
    if (state === "active") {
      onAppForeground();
    }
  };
  appStateSubscription = AppState.addEventListener("change", listener);
}

export function registerNetInfoTrigger() {
  if (netInfoUnsubscribe) return;
  netInfoUnsubscribe = NetInfo.addEventListener((state) => {
    if (state.isConnected && state.type === "wifi") {
      onWifiConnected();
    }
  });
}

export function cleanupSyncTriggers() {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
  if (netInfoUnsubscribe) {
    netInfoUnsubscribe();
    netInfoUnsubscribe = null;
  }
  if (safetyNetTimer) {
    clearTimeout(safetyNetTimer);
    safetyNetTimer = null;
  }
}

