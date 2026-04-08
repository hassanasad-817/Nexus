import { memo, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Pressable,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeContext";

export type Automation = {
  id: string;
  name: string;
  schedule_human: string | null;
  action_type: string;
  /** Cron expression, e.g. `0 8 * * *` (minute hour day month dow) */
  schedule?: string | null;
  last_run_status?: "success" | "failed" | null;
};

export type NotificationLogEntry = {
  id: string;
  title: string;
  delivered_at: string;
};

type Props = {
  automations: Automation[];
  onCreatePress: () => void;
  notificationLog?: NotificationLogEntry[];
  onBrowseTemplates?: () => void;
};

/** Parses standard 5-field cron; uses minute + hour for next daily occurrence. */
export function getNextTrigger(cronExpr: string): string {
  const parts = cronExpr.trim().split(/\s+/);
  if (parts.length < 2) return "Next: —";
  const minute = parseInt(parts[0]!, 10);
  const hour = parseInt(parts[1]!, 10);
  if (Number.isNaN(minute) || Number.isNaN(hour)) return "Next: —";

  const now = new Date();
  const target = new Date(now);
  target.setSeconds(0, 0);
  target.setMilliseconds(0);
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  const timeStr = target.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `Next: ${timeStr}`;
}

function actionTypeIcon(
  type: string,
  accent: string,
): { name: keyof typeof Ionicons.glyphMap; color: string } {
  if (type === "health_digest") {
    return { name: "fitness-outline", color: "#16a34a" };
  }
  if (type === "finance_digest") {
    return { name: "card-outline", color: "#d97706" };
  }
  if (type === "news_digest") {
    return { name: "newspaper-outline", color: accent };
  }
  if (type === "goal_check") {
    return { name: "flag-outline", color: "#7c3aed" };
  }
  if (type === "habit_nudge") {
    return { name: "repeat-outline", color: "#0d9488" };
  }
  return { name: "notifications-outline", color: "#4b5563" };
}

function isSameLocalDay(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const t = new Date();
  return (
    d.getFullYear() === t.getFullYear() &&
    d.getMonth() === t.getMonth() &&
    d.getDate() === t.getDate()
  );
}

function formatActivityTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function TodayAutomationsCardInner({
  automations,
  onCreatePress,
  notificationLog = [],
  onBrowseTemplates,
}: Props) {
  void onCreatePress;
  const { colors } = useTheme();
  const router = useRouter();
  const anim = useRef(new Animated.Value(1)).current;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginBottom: 16,
          borderRadius: 24,
          backgroundColor: colors.surface,
          paddingHorizontal: 16,
          paddingVertical: 12,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 2,
        },
        sectionTitle: {
          fontSize: 15,
          fontWeight: "700",
          color: colors.textPrimary,
        },
        link: {
          fontSize: 13,
          fontWeight: "600",
          color: colors.accent,
        },
        rowTitle: {
          fontSize: 14,
          fontWeight: "700",
          color: colors.textPrimary,
        },
        meta: {
          fontSize: 12,
          color: colors.textSecondary,
        },
        activityTitle: {
          flex: 1,
          fontSize: 13,
          color: colors.textPrimary,
        },
      }),
    [colors],
  );

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1.3,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 1.0,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  const todaysNotifications = useMemo(
    () => notificationLog.filter((e) => isSameLocalDay(e.delivered_at)),
    [notificationLog],
  );

  const shownAutomations = automations.slice(0, 3);
  const hasMoreAutomations = automations.length > 3;

  const activityRows = todaysNotifications.slice(0, 4);
  const hasMoreActivity = todaysNotifications.length > 4;

  return (
    <View style={styles.card}>
      <View
        style={{
          marginBottom: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          paddingBottom: 12,
        }}
      >
        <View className="flex-row items-center">
          <Animated.View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.success,
              transform: [{ scale: anim }],
            }}
          />
          <Text
            className="ml-2 text-[14px]"
            style={{ color: colors.success }}
          >
            Nexus is active
          </Text>
        </View>
        <Text style={{ fontSize: 13, color: colors.textSecondary }}>
          {automations.length} automations
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Running today</Text>

      {automations.length === 0 ? (
        <View className="mt-2">
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            No automations yet
          </Text>
          <Pressable
            onPress={() =>
              onBrowseTemplates
                ? onBrowseTemplates()
                : router.push("/(app)/discover")
            }
            className="mt-2 self-start"
          >
            <Text style={styles.link}>Browse templates →</Text>
          </Pressable>
        </View>
      ) : (
        <View className="mt-2">
          {shownAutomations.map((a) => {
            const icon = actionTypeIcon(a.action_type, colors.accent);
            const nextLine =
              a.schedule && a.schedule.trim().length > 0
                ? getNextTrigger(a.schedule)
                : a.schedule_human ?? "Next: —";
            const status = a.last_run_status;
            return (
              <View
                key={a.id}
                className="mt-2 flex-row items-center justify-between"
              >
                <Ionicons name={icon.name} size={18} color={icon.color} />
                <View className="mx-2 min-w-0 flex-1">
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {a.name}
                  </Text>
                  <Text style={styles.meta}>{nextLine}</Text>
                </View>
                {status === "success" ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.success}
                  />
                ) : status === "failed" ? (
                  <Ionicons name="close-circle" size={20} color={colors.error} />
                ) : (
                  <Ionicons
                    name="remove-circle-outline"
                    size={20}
                    color={colors.textTertiary}
                  />
                )}
              </View>
            );
          })}
          {hasMoreAutomations ? (
            <TouchableOpacity
              onPress={() => router.push("/(app)/automations")}
              className="mt-2 self-start"
            >
              <Text style={styles.link}>See all</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
        Today&apos;s activity
      </Text>

      {todaysNotifications.length === 0 ? (
        <Text style={{ marginTop: 8, fontSize: 13, color: colors.textSecondary }}>
          No activity yet today
        </Text>
      ) : (
        <View className="mt-2">
          {activityRows.map((entry) => (
            <View
              key={entry.id}
              className="mb-2 flex-row items-start"
            >
              <Text
                style={{ width: 48, fontSize: 12, color: colors.textSecondary }}
              >
                {formatActivityTime(entry.delivered_at)}
              </Text>
              <Text style={{ marginHorizontal: 4, fontSize: 12, color: colors.textTertiary }}>
                ·
              </Text>
              <Text
                style={styles.activityTitle}
                numberOfLines={2}
              >
                {entry.title}
              </Text>
            </View>
          ))}
          {hasMoreActivity ? (
            <TouchableOpacity
              onPress={() => router.push("/(app)/profile")}
              className="mt-1 self-start"
            >
              <Text style={styles.link}>View all activity</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
}

const TodayAutomationsCard = memo(
  TodayAutomationsCardInner,
  (prev, next) =>
    prev.onCreatePress === next.onCreatePress &&
    prev.onBrowseTemplates === next.onBrowseTemplates &&
    JSON.stringify(prev.automations) === JSON.stringify(next.automations) &&
    JSON.stringify(prev.notificationLog ?? []) ===
      JSON.stringify(next.notificationLog ?? []),
);

export default TodayAutomationsCard;
