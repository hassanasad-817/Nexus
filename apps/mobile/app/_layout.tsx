import "../global.css";
import "@/location/location.service";
import {
  Slot,
  useRouter,
  useSegments,
  useRootNavigationState,
} from "expo-router";
import { useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useAuthStore } from "@/store/auth.store";
import { createStorage } from "@/utils/storage";
import { ThemeProvider, useTheme } from "@/theme/ThemeContext";
import { registerPushToken } from "@/notifications/registerPushToken";

// Configure how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const queryClient = new QueryClient();
const storage = createStorage("app");

function BootScreen() {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.boot, { backgroundColor: colors.background }]}
    >
      <Text style={[styles.bootTitle, { color: colors.textPrimary }]}>
        Nexus
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const { isAuthenticated, isLoading, loadFromStorage } = useAuthStore();
  const [, setOnboardingComplete] = useState<boolean>(
    storage.getBoolean("onboarding:complete") ?? false,
  );

  useEffect(() => {
    loadFromStorage();
    const complete = storage.getBoolean("onboarding:complete") ?? false;
    setOnboardingComplete(complete);
  }, []);

  // Register push token when authenticated
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      registerPushToken();
    }
  }, [isAuthenticated, isLoading]);

  // Handle notification taps — navigate based on notification data
  useEffect(() => {
    const subscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as
          | { type?: string }
          | undefined;
        if (data?.type === "automation") {
          router.push("/(app)/automations");
        }
      });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // Wait until the root navigator is mounted or router.replace can appear as a blank screen.
    if (!navigationState?.key) return;
    if (isLoading) return;

    // Always read from storage so we have the latest value after onboarding completion.
    // (State alone is stale when notifications.tsx sets the flag and navigates.)
    const complete = storage.getBoolean("onboarding:complete") ?? false;
    setOnboardingComplete(complete);

    const root = segments[0] as string | undefined;
    const inAuth = root === "(auth)";
    const inOnboarding = root === "(onboarding)";
    const inApp = root === "(app)";

    if (!isAuthenticated && !inAuth) {
      router.replace("/sign-in");
      return;
    }

    if (isAuthenticated && !complete && !inOnboarding) {
      router.replace("/(onboarding)/domains");
      return;
    }

    if (isAuthenticated && complete && !inApp) {
      router.replace("/(app)");
    }
  }, [
    navigationState?.key,
    isAuthenticated,
    isLoading,
    segments,
  ]);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.flex}>
        <ThemeProvider>
          {isLoading ? (
            <BootScreen />
          ) : (
            <QueryClientProvider client={queryClient}>
              <BottomSheetModalProvider>
                <Slot />
              </BottomSheetModalProvider>
            </QueryClientProvider>
          )}
        </ThemeProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bootTitle: {
    fontSize: 24,
    fontWeight: "600",
  },
});
