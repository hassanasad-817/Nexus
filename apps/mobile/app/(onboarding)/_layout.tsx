import { Stack, useSegments, useRouter } from "expo-router";
import { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useOnboardingStore } from "@/store/onboarding.store";
import { Ionicons } from "@expo/vector-icons";

const TOTAL_STEPS = 4;

function Header() {
  const segments = useSegments();
  const router = useRouter();
  const progress = useSharedValue(0);
  const { currentStep } = useOnboardingStore();

  useEffect(() => {
    const step = currentStep || 1;
    progress.value = withTiming(step / TOTAL_STEPS, { duration: 300 });
  }, [currentStep]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const canGoBack = currentStep > 1;

  return (
    <View className="bg-[#0D1B2A] pt-12 pb-4 px-5">
      <View className="mb-3 flex-row items-center justify-between">
        {canGoBack ? (
          <TouchableOpacity
            className="h-9 w-9 items-center justify-center rounded-full bg-[#1B263B]"
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={18} color="#E0E1DD" />
          </TouchableOpacity>
        ) : (
          <View className="h-9 w-9" />
        )}
        <Text className="text-xs font-medium text-slate-200">
          Step {currentStep}/{TOTAL_STEPS}
        </Text>
        <View className="h-9 w-9" />
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-[#1B263B]">
        <Animated.View
          className="h-full rounded-full bg-sky-400"
          style={barStyle}
          // shared transition tag for smooth cross-screen progress
          sharedTransitionTag="onboardingProgress"
        />
      </View>
    </View>
  );
}

export default function OnboardingLayout() {
  return (
    <View className="flex-1 bg-[#0D1B2A]">
      <Header />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#0D1B2A" },
        }}
      />
    </View>
  );
}

