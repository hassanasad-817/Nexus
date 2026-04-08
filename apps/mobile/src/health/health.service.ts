import { Linking, Platform } from "react-native";
import { getMMKVStorage } from "@/utils/mmkv";

const STORAGE_KEY = "health:permissions_granted";

const storage = getMMKVStorage();

function setGranted(value: boolean): void {
  storage.set(STORAGE_KEY, value);
}

async function syncAfterGrant(): Promise<void> {
  const { syncHealthData } = await import("./health.sync");
  await syncHealthData();
}

/**
 * Requests Health Connect (Android) or HealthKit (iOS) read access, persists grant status,
 * then runs an initial health sync when access is granted.
 */
export async function requestHealthPermissions(): Promise<void> {
  if (Platform.OS === "android") {
    try {
      const hc = await import("react-native-health-connect");
      const { SdkAvailabilityStatus } = hc;

      const status = await hc.getSdkStatus();
      if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
        setGranted(false);
        hc.openHealthConnectSettings?.();
        return;
      }

      const ok = await hc.initialize();
      if (!ok) {
        setGranted(false);
        return;
      }

      await hc.requestPermission([
        { accessType: "read", recordType: "Steps" },
        { accessType: "read", recordType: "SleepSession" },
      ]);

      const grantedList = await hc.getGrantedPermissions();
      const granted = grantedList.some(
        (p: { accessType?: string; recordType?: string }) =>
          p.accessType === "read" && p.recordType === "Steps",
      );

      setGranted(granted);
      if (granted) {
        await syncAfterGrant();
      }
    } catch (e) {
      console.warn("[health] requestHealthPermissions (Android)", e);
      setGranted(false);
    }
    return;
  }

  if (Platform.OS === "ios") {
    try {
      const AppleHealthKit = (await import("react-native-health")).default;
      const permissions = {
        permissions: {
          read: [
            AppleHealthKit.Constants.Permissions.Steps,
            AppleHealthKit.Constants.Permissions.SleepAnalysis,
          ],
          write: [],
        },
      };

      await new Promise<void>((resolve, reject) => {
        AppleHealthKit.initHealthKit(permissions, (err: string) => {
          if (err) reject(new Error(err));
          else resolve();
        });
      });

      setGranted(true);
      await syncAfterGrant();
    } catch (e) {
      console.warn("[health] requestHealthPermissions (iOS)", e);
      setGranted(false);
      await Linking.openSettings();
    }
  }
}
