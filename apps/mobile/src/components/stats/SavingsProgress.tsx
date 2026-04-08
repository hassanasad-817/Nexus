import { memo, useEffect, useRef, useMemo } from "react";
import { View, Text, Animated, StyleSheet } from "react-native";
import { formatCurrency } from "@/utils/currency";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  current: number;
  target: number;
  deadline: string | null;
  currency: string | null;
};

function isOnTrack(current: number, target: number, deadline: string | null): boolean {
  if (!deadline || target <= 0) return true;
  const today = new Date();
  const end = new Date(deadline);
  const totalDays = Math.max(1, Math.round((end.getTime() - today.getTime()) / 86400000));
  const startDate = new Date(end.getTime() - totalDays * 86400000);
  const daysElapsed = Math.max(0, Math.round((today.getTime() - startDate.getTime()) / 86400000));
  const expectedProgress = target * (daysElapsed / Math.max(1, totalDays + daysElapsed));
  return current >= expectedProgress * 0.85;
}

function SavingsProgressInner({ current, target, deadline, currency }: Props) {
  const { colors } = useTheme();
  const progress = target > 0 ? Math.min(current / target, 1) : 0;
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  const width = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  const onTrack = isOnTrack(current, target, deadline);
  const statusText = onTrack ? "On track" : "Behind schedule";
  const statusColor = onTrack ? colors.success : colors.error;

  const daysRemaining = (() => {
    if (!deadline) return null;
    const today = new Date();
    const end = new Date(deadline);
    return Math.max(
      0,
      Math.round((end.getTime() - today.getTime()) / 86400000),
    );
  })();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginTop: 12,
          borderRadius: 16,
          backgroundColor: colors.surface,
          paddingHorizontal: 16,
          paddingVertical: 12,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 2,
        },
        title: {
          marginBottom: 4,
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        track: {
          height: 12,
          borderRadius: 6,
          backgroundColor: colors.surfaceTertiary,
          overflow: "hidden",
        },
        fill: {
          height: 12,
          borderRadius: 6,
          backgroundColor: colors.success,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Savings goal</Text>
      <View style={styles.track}>
        <Animated.View
          style={[
            styles.fill,
            {
              width,
            },
          ]}
        />
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          {formatCurrency(current, currency)} of{" "}
          {formatCurrency(target, currency)}
        </Text>
        {daysRemaining != null && (
          <Text style={{ fontSize: 12, color: colors.textTertiary }}>
            {daysRemaining} days left
          </Text>
        )}
      </View>
      <Text
        className="mt-1 text-xs font-semibold"
        style={{ color: statusColor }}
      >
        {statusText}
      </Text>
    </View>
  );
}

const SavingsProgress = memo(SavingsProgressInner);

export default SavingsProgress;
