import React, { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  suggestion: string;
  onPress: () => void;
};

function SuggestionCardInner({ suggestion, onPress }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      className="mb-3 rounded-3xl bg-[#D6E4F7] px-4 py-3"
    >
      <View className="flex-row items-center">
        <Ionicons name="sparkles-outline" size={16} color="#1B4F8A" />
        <Text
          className="ml-1 text-[11px] font-semibold uppercase text-[#1B4F8A]"
          style={{ letterSpacing: 1 }}
        >
          AI Suggestion
        </Text>
      </View>
      <Text className="mt-2 text-lg text-[#0D1B2A]">
        {suggestion}
      </Text>
    </TouchableOpacity>
  );
}

const SuggestionCard = memo(
  SuggestionCardInner,
  (prev, next) => prev.suggestion === next.suggestion,
);

export default SuggestionCard;

