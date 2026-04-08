import { Stack, useRouter } from "expo-router";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { useEffect, useMemo } from "react";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOnboardingStore } from "@/store/onboarding.store";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeContext";

const TOTAL_STEPS = 4;

function Header() {
  const { colors } = useTheme();
  const router = useRouter();
  const progress = useSharedValue(0);
  const { currentStep } = useOnboardingStore();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const step = currentStep || 1;
    progress.value = withTiming(step / TOTAL_STEPS, { duration: 300 });
  }, [currentStep]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const canGoBack = currentStep > 1;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        header: {
          backgroundColor: colors.background,
          paddingBottom: 16,
          paddingHorizontal: 20,
        },
        headerRow: {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        },
        iconBtn: {
          height: 36,
          width: 36,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          backgroundColor: colors.surfaceSecondary,
        },
        stepLabel: {
          fontSize: 12,
          fontWeight: "500",
          color: colors.textSecondary,
        },
        progressTrack: {
          height: 6,
          borderRadius: 999,
          overflow: "hidden",
          backgroundColor: colors.surfaceSecondary,
        },
        progressFill: {
          height: "100%",
          borderRadius: 999,
          backgroundColor: colors.accent,
        },
      }),
    [colors],
  );

  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.headerRow}>
        {canGoBack ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.iconBtn} />
        )}
        <Text style={styles.stepLabel}>
          Step {currentStep}/{TOTAL_STEPS}
        </Text>
        <View style={styles.iconBtn} />
      </View>
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, barStyle]} />
      </View>
    </View>
  );
}

export default function OnboardingLayout() {
  const { colors } = useTheme();
  return (
    <View style={[stylesRoot.root, { backgroundColor: colors.background }]}>
      <Header />
      <View style={stylesRoot.stackShell}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: "slide_from_right",
          }}
        />
      </View>
    </View>
  );
}

const stylesRoot = StyleSheet.create({
  root: {
    flex: 1,
  },
  stackShell: {
    flex: 1,
    minHeight: 0,
  },
});
