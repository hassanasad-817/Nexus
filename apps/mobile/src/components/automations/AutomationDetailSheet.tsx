import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, LayoutAnimation, Platform } from "react-native";
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSmartQuery } from "@/api/query-client";
import { apiClient } from "@/api/client";
import SkeletonBox from "@/components/SkeletonBox";
import CronPicker from "@/components/CronPicker";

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
  const sheetRef = useRef<BottomSheet | null>(null);
  const snapPoints = useMemo(() => ["70%", "95%"], []);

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
    <BottomSheet
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={onClose}
    >
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      >
        <Text className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Automation
        </Text>
        <TextInput
          className="mt-1 text-lg font-semibold text-[#0D1B2A]"
          value={name}
          onChangeText={setName}
          placeholder="Name"
          placeholderTextColor="#9CA3AF"
        />

        <View className="mt-3 flex-row items-center justify-between">
          <View>
            <Text className="text-xs font-semibold text-[#0D1B2A]">
              Schedule
            </Text>
            <Text className="text-[11px] text-slate-500">
              {automation.schedule_human ?? cron}
            </Text>
          </View>
          <TouchableOpacity
            onPress={toggleCron}
            className="rounded-full border border-[#0D1B2A] px-3 py-1"
          >
            <Text className="text-xs font-semibold text-[#0D1B2A]">
              Edit schedule
            </Text>
          </TouchableOpacity>
        </View>

        {showCron && (
          <CronPicker value={cron} onChange={setCron} />
        )}

        <View className="mt-4">
          <Text className="mb-1 text-xs font-semibold text-[#0D1B2A]">
            Notification title
          </Text>
          <TextInput
            className="rounded-2xl bg-white px-3 py-2 text-sm text-[#0D1B2A]"
            value={title}
            onChangeText={setTitle}
            placeholder="Title shown in push"
            placeholderTextColor="#9CA3AF"
          />
        </View>
        <View className="mt-3">
          <Text className="mb-1 text-xs font-semibold text-[#0D1B2A]">
            Notification body
          </Text>
          <TextInput
            className="min-h-[72px] rounded-2xl bg-white px-3 py-2 text-sm text-[#0D1B2A]"
            value={body}
            onChangeText={setBody}
            placeholder="Body text for the notification"
            placeholderTextColor="#9CA3AF"
            multiline
          />
        </View>

        <View className="mt-4 flex-row space-x-3">
          <TouchableOpacity
            onPress={onRunNow}
            className="flex-1 items-center rounded-full border border-sky-500 py-2"
          >
            <Text className="text-xs font-semibold text-sky-500">
              Run now
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={!dirty}
            onPress={handleSave}
            className={`flex-1 items-center rounded-full py-2 ${
              dirty ? "bg-sky-500" : "bg-slate-400"
            }`}
          >
            <Text className="text-xs font-semibold text-slate-900">
              Save changes
            </Text>
          </TouchableOpacity>
        </View>

        <View className="mt-5">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
            <Text className="text-[11px] text-slate-500">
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
                  ? "#16a34a"
                  : r.status === "failed"
                  ? "#dc2626"
                  : "#9CA3AF";
              return (
                <View
                  key={r.id}
                  className="mb-2 flex-row items-center justify-between rounded-2xl bg-white px-3 py-2"
                >
                  <Text className="text-[11px] text-slate-700">
                    {new Date(r.created_at).toLocaleString()}
                  </Text>
                  <View className="flex-row items-center">
                    <Text
                      className="mr-1 text-[11px] font-semibold"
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
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const AutomationDetailSheet = memo(AutomationDetailSheetInner);

export default AutomationDetailSheet;

