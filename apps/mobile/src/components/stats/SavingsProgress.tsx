import React, { memo, useEffect, useRef } from "react";
import { View, Text, Animated } from "react-native";
import { formatCurrency } from "@/utils/currency";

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
  const statusColor = onTrack ? "#16a34a" : "#dc2626";

  const daysRemaining = (() => {
    if (!deadline) return null;
    const today = new Date();
    const end = new Date(deadline);
    return Math.max(
      0,
      Math.round((end.getTime() - today.getTime()) / 86400000),
    );
  })();

  return (
    <View className="mt-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
      <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
        Savings goal
      </Text>
      <View
        style={{
          height: 12,
          borderRadius: 6,
          backgroundColor: "#E9ECEF",
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={{
            height: 12,
            borderRadius: 6,
            backgroundColor: "#22c55e",
            width,
          }}
        />
      </View>
      <View className="mt-2 flex-row justify-between">
        <Text className="text-xs text-slate-600">
          {formatCurrency(current, currency)} of{" "}
          {formatCurrency(target, currency)}
        </Text>
        {daysRemaining != null && (
          <Text className="text-xs text-slate-500">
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

