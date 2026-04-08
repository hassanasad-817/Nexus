import { memo, useMemo } from "react";
import { View, Text, TouchableOpacity, Alert, Switch } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeContext";
import type { lightColors } from "@/theme/colors";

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

function typeColors(
  type: string,
  colors: typeof lightColors,
): { bg: string; fg: string } {
  switch (type) {
    case "health_digest":
      return { bg: colors.healthLight, fg: colors.health };
    case "finance_digest":
      return { bg: colors.warningLight, fg: colors.warning };
    case "news_digest":
      return { bg: colors.productivityLight, fg: colors.primaryLight };
    case "goal_check":
      return { bg: colors.newsLight, fg: colors.news };
    case "habit_nudge":
      return { bg: colors.successLight, fg: colors.success };
    default:
      return { bg: colors.surfaceTertiary, fg: colors.textSecondary };
  }
}

function AutomationCardInner(props: Props) {
  const { colors } = useTheme();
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

  const { bg, fg } = typeColors(action_type, colors);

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
        backgroundColor: colors.error,
        borderRadius: 16,
        marginVertical: 4,
      }}
    >
      <Ionicons name="trash" size={20} color={colors.textInverse} />
      <Text style={{ marginTop: 4, fontSize: 11, fontWeight: "600", color: colors.textInverse }}>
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
        backgroundColor: colors.accent,
        borderRadius: 16,
        marginVertical: 4,
      }}
    >
      <Ionicons name="create-outline" size={20} color={colors.textInverse} />
      <Text style={{ marginTop: 4, fontSize: 11, fontWeight: "600", color: colors.textInverse }}>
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
      ? colors.success
      : last_run_status === "failed"
        ? colors.error
        : colors.textTertiary;

  const lastRunLabel = last_run_at
    ? new Date(last_run_at).toLocaleString()
    : "No runs yet";

  const cardStyle = useMemo(
    () => ({
      marginHorizontal: 12,
      marginVertical: 8,
      borderRadius: 16,
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 12,
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    }),
    [colors.surface],
  );

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      overshootFriction={8}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onPress(id)}
        style={cardStyle}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text
              className="text-sm font-semibold"
              style={{ color: colors.textPrimary }}
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text style={{ marginTop: 2, fontSize: 11, color: colors.textSecondary }}>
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
              thumbColor={is_active ? colors.success : colors.textTertiary}
            />
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textTertiary}
              style={{ marginTop: 4 }}
            />
          </View>
        </View>
        <View className="mt-2 flex-row items-center">
          <Ionicons name={statusIcon as any} size={14} color={statusColor} />
          <Text style={{ marginLeft: 4, fontSize: 11, color: colors.textSecondary }}>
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
