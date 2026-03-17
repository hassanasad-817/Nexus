import React, { memo } from "react";
import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  correlation: number | null;
};

function CorrelationCardInner({ correlation }: Props) {
  if (correlation == null || Math.abs(correlation) < 0.5) {
    return null;
  }

  const positive = correlation > 0.5;
  const bg = positive ? "#D4EDDA" : "#FDECEA";
  const borderColor = positive ? "#22c55e" : "#ef4444";

  let text = "";
  if (!positive) {
    const x = Math.round(Math.abs(correlation) * 30);
    text = `Your sleep drops by ~${x} min for every 30 extra min of screen time.`;
  } else {
    text = "More screen time correlates with better sleep this week.";
  }

  return (
    <View
      className="mt-3 rounded-2xl px-3 py-2"
      style={{
        backgroundColor: bg,
        borderLeftWidth: 4,
        borderLeftColor: borderColor,
      }}
    >
      <View className="mb-1 flex-row items-center">
        <Ionicons name="analytics-outline" size={20} color="#111827" />
        <Text className="ml-1 text-xs font-semibold text-[#111827]">
          Sleep vs screen time
        </Text>
      </View>
      <Text className="text-xs text-[#111827]">
        {text}
      </Text>
      <Text className="mt-1 text-[11px] text-slate-600">
        r = {correlation.toFixed(2)}
      </Text>
    </View>
  );
}

const CorrelationCard = memo(CorrelationCardInner);

export default CorrelationCard;

