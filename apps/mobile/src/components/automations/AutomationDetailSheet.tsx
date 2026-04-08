import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  LayoutAnimation,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSmartQuery } from "@/api/query-client";
import { apiClient } from "@/api/client";
import SkeletonBox from "@/components/SkeletonBox";
import CronPicker from "@/components/CronPicker";
import { useTheme } from "@/theme/ThemeContext";

const SCREEN_HEIGHT = Dimensions.get("window").height;

type Automation = {
  id: string;
  name: string;
  schedule: string;
  schedule_human?: string | null;
  config?: {
    notification_title?: string;
    notification_body?: string;
  } | null;
};

type Props = {
  automation: Automation | null;
  onClose: () => void;
  onSave: (updates: Partial<Automation>) => void;
  onRunNow: () => void;
};

type Run = {
  id: string;
  created_at: string;
  status: string | null;
};

function AutomationDetailSheetInner({
  automation,
  onClose,
  onSave,
  onRunNow,
}: Props) {
  const { colors } = useTheme();
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  const [name, setName] = useState("");
  const [cron, setCron] = useState("0 8 * * *");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [showCron, setShowCron] = useState(false);

  const initialRef = useRef<{
    name: string;
    cron: string;
    title: string;
    body: string;
  } | null>(null);

  useEffect(() => {
    if (!automation) return;
    const cfg = (automation.config ?? {}) as any;
    const init = {
      name: automation.name ?? "",
      cron: automation.schedule ?? "0 8 * * *",
      title: cfg.notification_title ?? "",
      body: cfg.notification_body ?? "",
    };
    initialRef.current = init;
    setName(init.name);
    setCron(init.cron);
    setTitle(init.title);
    setBody(init.body);
  }, [automation]);

  useEffect(() => {
    if (!automation) return;
    translateY.setValue(SCREEN_HEIGHT);
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  }, [automation?.id, translateY, automation]);

  const handleClose = useCallback(() => {
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(() => onClose());
  }, [onClose, translateY]);

  const { data: runsData, isLoading: runsLoading } = useSmartQuery<{
    runs: Run[];
  }>({
    queryKey: ["runs", automation?.id],
    queryFn: async () => {
      const res = await apiClient.get(`/automations/${automation?.id}/runs`);
      return res.data;
    },
    enabled: !!automation?.id,
  });

  if (!automation) {
    return null;
  }

  const initial = initialRef.current;
  const dirty =
    !!initial &&
    (initial.name !== name ||
      initial.cron !== cron ||
      initial.title !== title ||
      initial.body !== body);

  const toggleCron = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowCron((v) => !v);
  };

  const handleSave = () => {
    const updates: Partial<Automation> = {
      name,
      schedule: cron,
      config: {
        notification_title: title,
        notification_body: body,
      },
    };
    onSave(updates);
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          justifyContent: "flex-end",
        }}
      >
        <TouchableOpacity
          style={{ flex: 1 }}
          activeOpacity={1}
          onPress={handleClose}
        />
        <Animated.View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: SCREEN_HEIGHT * 0.95,
            transform: [{ translateY }],
          }}
        >
          <View
            style={{
              alignItems: "center",
              paddingTop: 12,
              paddingBottom: 8,
            }}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.border,
              }}
            />
          </View>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={{ marginTop: 4, fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, color: colors.textSecondary }}>
              Automation
            </Text>
            <TextInput
              style={{
                marginTop: 4,
                fontSize: 18,
                fontWeight: "600",
                color: colors.textPrimary,
              }}
              value={name}
              onChangeText={setName}
              placeholder="Name"
              placeholderTextColor={colors.textTertiary}
            />

            <View className="mt-3 flex-row items-center justify-between">
              <View>
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>
                  Schedule
                </Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                  {automation.schedule_human ?? cron}
                </Text>
              </View>
              <TouchableOpacity
                onPress={toggleCron}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: colors.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>
                  Edit schedule
                </Text>
              </TouchableOpacity>
            </View>

            {showCron && (
              <CronPicker value={cron} onChange={setCron} />
            )}

            <View className="mt-4">
              <Text style={{ marginBottom: 4, fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>
                Notification title
              </Text>
              <TextInput
                style={{
                  borderRadius: 16,
                  backgroundColor: colors.surfaceSecondary,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  fontSize: 14,
                  color: colors.textPrimary,
                }}
                value={title}
                onChangeText={setTitle}
                placeholder="Title shown in push"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
            <View className="mt-3">
              <Text style={{ marginBottom: 4, fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>
                Notification body
              </Text>
              <TextInput
                style={{
                  minHeight: 72,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceSecondary,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  fontSize: 14,
                  color: colors.textPrimary,
                }}
                value={body}
                onChangeText={setBody}
                placeholder="Body text for the notification"
                placeholderTextColor={colors.textTertiary}
                multiline
              />
            </View>

            <View className="mt-4 flex-row space-x-3">
              <TouchableOpacity
                onPress={onRunNow}
                style={{
                  flex: 1,
                  alignItems: "center",
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: colors.accent,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>
                  Run now
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={!dirty}
                onPress={handleSave}
                style={{
                  flex: 1,
                  alignItems: "center",
                  borderRadius: 999,
                  paddingVertical: 8,
                  backgroundColor: dirty ? colors.accent : colors.textTertiary,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: dirty ? "#FFFFFF" : colors.textPrimary,
                  }}
                >
                  Save changes
                </Text>
              </TouchableOpacity>
            </View>

            <View className="mt-5">
              <Text style={{ marginBottom: 8, fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, color: colors.textSecondary }}>
                Last 10 runs
              </Text>
              {runsLoading ? (
                <View>
                  <SkeletonBox width="100%" height={36} borderRadius={12} />
                  <View className="mt-2">
                    <SkeletonBox width="100%" height={36} borderRadius={12} />
                  </View>
                  <View className="mt-2">
                    <SkeletonBox width="100%" height={36} borderRadius={12} />
                  </View>
                </View>
              ) : !runsData?.runs?.length ? (
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                  No recent runs recorded.
                </Text>
              ) : (
                runsData.runs.map((r) => {
                  const icon =
                    r.status === "success"
                      ? "checkmark-circle"
                      : r.status === "failed"
                      ? "close-circle"
                      : "time-outline";
                  const color =
                    r.status === "success"
                      ? colors.success
                      : r.status === "failed"
                      ? colors.error
                      : colors.textTertiary;
                  return (
                    <View
                      key={r.id}
                      style={{
                        marginBottom: 8,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderRadius: 16,
                        backgroundColor: colors.surfaceSecondary,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                      }}
                    >
                      <Text style={{ fontSize: 11, color: colors.textPrimary }}>
                        {new Date(r.created_at).toLocaleString()}
                      </Text>
                      <View className="flex-row items-center">
                        <Ionicons
                          name={icon as keyof typeof Ionicons.glyphMap}
                          size={16}
                          color={color}
                        />
                        <Text
                          className="ml-1 text-[11px] font-semibold"
                          style={{ color }}
                        >
                          {r.status ?? "unknown"}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const AutomationDetailSheet = memo(AutomationDetailSheetInner);

export default AutomationDetailSheet;
