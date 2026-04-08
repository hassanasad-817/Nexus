import { Alert, Platform, ToastAndroid } from "react-native";

export type ToastType = "success" | "error" | "info" | "warning";

const DEFAULT_TYPE: ToastType = "info";

function getTitle(type: ToastType) {
  switch (type) {
    case "success":
      return "Success";
    case "error":
      return "Error";
    case "warning":
      return "Warning";
    default:
      return "Info";
  }
}

/**
 * Lightweight toast helper.
 * - Android: ToastAndroid
 * - iOS/Web: Alert fallback
 */
export function showToast(message: string, type: ToastType = DEFAULT_TYPE) {
  if (!message) return;

  const title = getTitle(type);

  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert(title, message);
}

