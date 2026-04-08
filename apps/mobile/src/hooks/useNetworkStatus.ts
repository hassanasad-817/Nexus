import { useEffect, useState } from "react";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";

export function useNetworkStatus() {
  const [state, setState] = useState<NetInfoState | null>(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((s) => setState(s));
    // Prime initial value.
    NetInfo.fetch().then((s) => setState(s)).catch(() => {});
    return () => unsubscribe();
  }, []);

  // Keep the app usable even before NetInfo reports.
  const isConnected = state?.isConnected ?? true;
  const isInternetReachable =
    state?.isInternetReachable ?? (state?.isConnected ? true : false);

  return {
    isConnected,
    isInternetReachable,
  };
}

