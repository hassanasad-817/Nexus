import React, { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Automation = {
  id: string;
  name: string;
  schedule_human: string | null;
  action_type: string;
};

type Props = {
  automations: Automation[];
  onCreatePress: () => void;
};

function TodayAutomationsCardInner({ automations, onCreatePress }: Props) {
  return (
    <View className="mb-4 rounded-3xl bg-white px-4 py-3 shadow-sm">
      <View className="mb-2 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Ionicons name="flash-outline" size={18} color="#0D1B2A" />
          <Text className="ml-1 text-lg font-semibold text-[#0D1B2A]">
            Running today
          </Text>
        </View>
        <Text className="text-xs text-slate-500">
          {automations.length} active
        </Text>
      </View>
      {automations.length === 0 ? (
        <View className="mt-1 flex-row items-center justify-between">
          <Ionicons
            name="add-circle-outline"
            size={32}
            color="#6B7E9A"
            style={{ marginRight: 8 }}
          />
          <Text className="flex-1 text-[13px] text-slate-500">
            No automations are scheduled for today yet.
          </Text>
          <TouchableOpacity onPress={onCreatePress}>
            <View className="flex-row items-center">
              <Ionicons name="add-outline" size={16} color="#4a9eed" />
              <Text className="ml-1 text-[13px] font-semibold text-sky-600">
                Create one
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        automations.map((a) => (
          <View
            key={a.id}
            className="mt-2 flex-row items-center justify-between"
          >
            <View className="flex-1 pr-2">
              <Text className="text-[13px] font-medium text-[#111827]">
                {a.name}
              </Text>
              <Text className="text-[11px] text-slate-500">
                {a.schedule_human ?? "Scheduled"}
              </Text>
            </View>
            <View className="flex-row items-center space-x-1">
              <TypeBadge type={a.action_type} />
            </View>
          </View>
        ))
      )}
    </View>
  );
}

function TypeBadge({ type }: { type: string }) {
  let bg = "#E5E7EB";
  let fg = "#374151";
  let icon: any = "notifications-outline";

  if (type === "health_digest") {
    bg = "#D4EDDA";
    fg = "#1A4731";
    icon = "fitness-outline";
  } else if (type === "finance_digest") {
    bg = "#FFF3CD";
    fg = "#7B5200";
    icon = "card-outline";
  } else if (type === "news_digest") {
    bg = "#D6E4F7";
    fg = "#1B4F8A";
    icon = "newspaper-outline";
  } else if (type === "goal_check") {
    bg = "#EDE7F6";
    fg = "#4527A0";
    icon = "flag-outline";
  } else if (type === "habit_nudge") {
    bg = "#C3FAE8";
    fg = "#0E6B72";
    icon = "repeat-outline";
  }

  return (
    <View
      className="flex-row items-center rounded-full px-2 py-0.5"
      style={{ backgroundColor: bg }}
    >
      <Ionicons name={icon} size={12} color={fg} />
      <Text
        className="ml-1 text-[10px] font-semibold capitalize"
        style={{ color: fg }}
      >
        {type.replace("_", " ")}
      </Text>
    </View>
  );
}

const TodayAutomationsCard = memo(
  TodayAutomationsCardInner,
  (prev, next) =>
    prev.automations.length === next.automations.length &&
    prev.automations[0]?.id === next.automations[0]?.id,
);

export default TodayAutomationsCard;

