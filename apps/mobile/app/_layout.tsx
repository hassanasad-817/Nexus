import { Slot, useRouter, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MMKV } from "react-native-mmkv";
import { useAuthStore } from "@/store/auth.store";

const queryClient = new QueryClient();
const storage = new MMKV();

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, isLoading, loadFromStorage } = useAuthStore();
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(
    storage.getBoolean("onboarding:complete") ?? false,
  );

  useEffect(() => {
    loadFromStorage();
    const complete = storage.getBoolean("onboarding:complete") ?? false;
    setOnboardingComplete(complete);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const root = segments[0] as string | undefined;
    const inAuth = root === "(auth)";
    const inOnboarding = root === "(onboarding)";
    const inApp = root === "(app)";

    if (!isAuthenticated && !inAuth) {
      router.replace("/(auth)");
      return;
    }

    if (isAuthenticated && !onboardingComplete && !inOnboarding) {
      router.replace("/(onboarding)/domains");
      return;
    }

    if (isAuthenticated && onboardingComplete && !inApp) {
      router.replace("/(app)");
    }
  }, [isAuthenticated, onboardingComplete, isLoading, segments]);

  if (isLoading) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center bg-[#0D1B2A]">
          <Text className="text-2xl font-semibold text-slate-100">
            Nexus
          </Text>
        </View>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <BottomSheetModalProvider>
          <Slot />
        </BottomSheetModalProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

