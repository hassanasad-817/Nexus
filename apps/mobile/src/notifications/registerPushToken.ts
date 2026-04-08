import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import apiClient from "@/api/client";

const PROJECT_ID = "42399b51-e3d1-475e-b273-30c6ee8eb365";

/**
 * Requests push notification permissions and registers the
 * Expo Push Token with the backend.
 *
 * Must be called after the user is authenticated (needs Bearer token).
 * The token format is `ExponentPushToken[...]` which the Expo Push API
 * routes to either FCM (Android) or APNs (iOS) automatically.
 */
export async function registerPushToken(): Promise<void> {
  try {
    // 1. Request permission
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("[push] notification permission not granted");
      return;
    }

    // 2. Get the Expo Push Token (NOT a raw FCM/APNs token)
    const projectId =
      (Constants.expoConfig?.extra?.eas as { projectId?: string })
        ?.projectId ?? PROJECT_ID;

    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    const token = tokenData.data; // "ExponentPushToken[...]"

    if (__DEV__) {
      console.log("[push] Expo Push Token:", token);
    }

    // 3. Register with backend
    await apiClient.post("/user/device-token", {
      token,
      platform: Platform.OS as "android" | "ios",
    });

    console.log("[push] token registered with backend");
  } catch (err) {
    console.warn("[push] failed to register push token:", err);
  }
}
