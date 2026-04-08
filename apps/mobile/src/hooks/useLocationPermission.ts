import { useEffect, useRef } from "react";
import { Platform, PermissionsAndroid } from "react-native";

/**
 * Requests foreground location once when the main app shell mounts (after sign-in).
 * Android: uses PermissionsAndroid (no expo-location — avoids Gradle resolving
 * io.nlopez.smartlocation, which can fail behind strict networks).
 * iOS: add expo-location or react-native-permissions later if you need the system dialog;
 * manifest strings can live in app.json → ios.infoPlist when you add a native module.
 */
export function useRequestForegroundLocationOnce() {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    if (Platform.OS !== "android") return;

    void (async () => {
      try {
        const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
        const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
        const hasFine = await PermissionsAndroid.check(fine);
        const hasCoarse = await PermissionsAndroid.check(coarse);
        if (hasFine || hasCoarse) return;

        await PermissionsAndroid.requestMultiple([fine, coarse]);
      } catch {
        // Ignore (e.g. emulator quirks)
      }
    })();
  }, []);
}
