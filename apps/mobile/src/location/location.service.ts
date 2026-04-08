import ngeohash from "ngeohash";
import { Platform } from "react-native";
import { getMMKVStorage } from "@/utils/mmkv";

export const LOCATION_TASK_NAME = "location-task";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let TaskManager: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  TaskManager = require("expo-task-manager");
} catch {
  TaskManager = null;
}

const storage = getMMKVStorage();

/** Latest sample for stay-point / automation pipeline (stub). */
let _currentLocation:
  | { coords: { latitude: number; longitude: number } }
  | undefined;
let _lastEncodedGeohash: string | undefined;

function processSamples(): void {
  if (!_currentLocation) return;
  const uid = storage.getString("auth:user_id");
  if (!uid) return;
  const { latitude, longitude } = _currentLocation.coords;
  const geohash =
    _lastEncodedGeohash ?? ngeohash.encode(latitude, longitude, 7);
  storage.set("location:last_geohash", geohash);
  storage.set("location:last_lat", latitude);
  storage.set("location:last_lng", longitude);
  storage.set("location:last_sample_at", new Date().toISOString());
}

// Only define the task if TaskManager is available
if (TaskManager) {
  try {
    TaskManager.defineTask(
      LOCATION_TASK_NAME,
      async ({ data, error }: { data?: unknown; error?: unknown }) => {
        if (error || !data) return;
        const { locations } = data as {
          locations?: Array<{ coords: { latitude: number; longitude: number } }>;
        };
        if (!locations?.length) return;
        for (const location of locations) {
          _lastEncodedGeohash = ngeohash.encode(
            location.coords.latitude,
            location.coords.longitude,
            7,
          );
          _currentLocation = location;
          processSamples();
        }
        _currentLocation = undefined;
        _lastEncodedGeohash = undefined;
      },
    );
  } catch {
    /* TaskManager present but defineTask failed */
  }
}

export async function startTracking(): Promise<void> {
  if (Platform.OS === "web") return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Location = require("expo-location") as typeof import("expo-location");

    const { status: fg } = await Location.requestForegroundPermissionsAsync();
    if (fg !== "granted") return;

    const bgAvailable = await Location.isBackgroundLocationAvailableAsync();
    if (!bgAvailable) {
      storage.set("location:background_granted", false);
      console.warn("[location] Background location not available on this device");
      return;
    }

    const { status: bg } = await Location.requestBackgroundPermissionsAsync();
    storage.set("location:background_granted", bg === "granted");

    if (!TaskManager) {
      console.warn(
        "[location] TaskManager not available, using foreground only",
      );
      return;
    }

    const started = await Location.hasStartedLocationUpdatesAsync(
      LOCATION_TASK_NAME,
    );
    if (started) return;

    await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: 50,
      deferredUpdatesInterval: 300000,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Nexus",
        notificationBody: "Tracking location for automations",
        notificationColor: "#0D1B2A",
      },
    });
  } catch (err) {
    console.warn("[location] Could not start background tracking:", err);
  }
}
