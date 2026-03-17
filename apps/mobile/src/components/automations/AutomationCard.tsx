import React, { memo } from "react";
import { View, Text, TouchableOpacity, Alert, Switch } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";

type Props = {
  id: string;
  name: string;
  schedule_human: string | null;
  action_type: string;
  is_active: boolean;
  last_run_at: string | null;
  last_run_status: string | null;
  onToggle: (id: string) => void;
  onPress: (id: string) => void;
  onDelete: (id: string) => void;
};

function typeColors(type: string): { bg: string; fg: string } {
  switch (type) {
    case "health_digest":
      return { bg: "#D4EDDA", fg: "#1A4731" };
    case "finance_digest":
      return { bg: "#FFF3CD", fg: "#7B5200" };
    case "news_digest":
      return { bg: "#D6E4F7", fg: "#1B4F8A" };
    case "goal_check":
      return { bg: "#EDE7F6", fg: "#4527A0" };
    case "habit_nudge":
      return { bg: "#C3FAE8", fg: "#0E6B72" };
    default:
      return { bg: "#E9ECEF", fg: "#444444" };
  }
}

function AutomationCardInner(props: Props) {
  const {
    id,
    name,
    schedule_human,
    action_type,
    is_active,
    last_run_at,
    last_run_status,
    onToggle,
    onPress,
    onDelete,
  } = props;

  const { bg, fg } = typeColors(action_type);

  const renderRightActions = () => (
    <TouchableOpacity
      onPress={() => {
        Alert.alert(
          "Delete automation?",
          `"${name}" will be removed permanently.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: () => onDelete(id),
            },
          ],
        );
      }}
      style={{
        width: 80,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#dc2626",
        borderRadius: 16,
        marginVertical: 4,
      }}
    >
      <Ionicons name="trash" size={20} color="#F9FAFB" />
      <Text className="mt-1 text-[11px] font-semibold text-slate-50">
        Delete
      </Text>
    </TouchableOpacity>
  );

  const renderLeftActions = () => (
    <TouchableOpacity
      onPress={() => onPress(id)}
      style={{
        width: 80,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#2563eb",
        borderRadius: 16,
        marginVertical: 4,
      }}
    >
      <Ionicons name="create-outline" size={20} color="#EFF6FF" />
      <Text className="mt-1 text-[11px] font-semibold text-slate-50">
        Edit
      </Text>
    </TouchableOpacity>
  );

  const statusIcon =
    last_run_status === "success"
      ? "checkmark-circle"
      : last_run_status === "failed"
      ? "close-circle"
      : "remove-circle-outline";
  const statusColor =
    last_run_status === "success"
      ? "#16a34a"
      : last_run_status === "failed"
      ? "#dc2626"
      : "#9CA3AF";

  const lastRunLabel = last_run_at
    ? new Date(last_run_at).toLocaleString()
    : "No runs yet";

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      overshootFriction={8}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onPress(id)}
        className="mx-3 my-2 rounded-2xl bg-white px-4 py-3 shadow-sm"
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text
              className="text-sm font-semibold text-[#0D1B2A]"
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text className="mt-0.5 text-[11px] text-slate-500">
              {schedule_human ?? "Scheduled"}
            </Text>
            <View className="mt-1 flex-row items-center">
              <View
                className="mr-2 rounded-full px-2 py-0.5"
                style={{ backgroundColor: bg }}
              >
                <Text
                  className="text-[10px] font-semibold capitalize"
                  style={{ color: fg }}
                >
                  {action_type.replace("_", " ")}
                </Text>
              </View>
            </View>
          </View>
          <View className="items-end">
            <Switch
              value={is_active}
              onValueChange={() => onToggle(id)}
              thumbColor={is_active ? "#22c55e" : "#9CA3AF"}
            />
            <Ionicons
              name="chevron-forward"
              size={18}
              color="#9CA3AF"
              style={{ marginTop: 4 }}
            />
          </View>
        </View>
        <View className="mt-2 flex-row items-center">
          <Ionicons name={statusIcon as any} size={14} color={statusColor} />
          <Text className="ml-1 text-[11px] text-slate-500">
            {lastRunLabel}
          </Text>
        </View>
      </TouchableOpacity>
    </Swipeable>
  );
}

const AutomationCard = memo(
  AutomationCardInner,
  (prev, next) =>
    prev.id === next.id &&
    prev.is_active === next.is_active &&
    prev.last_run_status === next.last_run_status &&
    prev.last_run_at === next.last_run_at,
);

export default AutomationCard;

