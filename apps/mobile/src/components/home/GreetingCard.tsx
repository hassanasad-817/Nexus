import React, { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import LifeScoreRing from "@/components/LifeScoreRing";

type Props = {
  greeting: string;
  date: string;
  lifeScore: number;
  breakdown: {
    health?: number;
    finance?: number;
    productivity?: number;
    news?: number;
  };
  onScorePress: () => void;
};

function GreetingCardInner({
  greeting,
  date,
  lifeScore,
  breakdown,
  onScorePress,
}: Props) {
  return (
    <View className="mb-3 rounded-3xl bg-white px-5 py-4 shadow-sm">
      <View className="mb-4">
        <Text className="text-2xl font-bold text-[#0D1B2A]">
          {greeting}
        </Text>
        <Text className="mt-1 text-sm text-slate-500">{date}</Text>
      </View>
      <View className="flex-row items-center">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onScorePress}
        >
          <LifeScoreRing score={lifeScore} size={96} />
        </TouchableOpacity>
        <View className="ml-4 flex-1">
          <Text className="text-sm font-semibold text-[#0D1B2A]">
            Your overall score today
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            Tap the ring to see how health, finance, productivity and news
            each contribute.
          </Text>
        </View>
      </View>
    </View>
  );
}

const GreetingCard = memo(
  GreetingCardInner,
  (prev, next) =>
    prev.lifeScore === next.lifeScore &&
    prev.greeting === next.greeting,
);

export default GreetingCard;

