import React, { useCallback, useMemo, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSmartQuery } from "@/api/query-client";
import { apiClient } from "@/api/client";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import SkeletonBox from "@/components/SkeletonBox";
import AutomationCard from "@/components/automations/AutomationCard";
import AutomationDetailSheet from "@/components/automations/AutomationDetailSheet";
import { showToast } from "@/components/Toast";

type Automation = {
  id: string;
  name: string;
  schedule: string;
  schedule_human: string | null;
  action_type: string;
  is_active: boolean;
  last_run_at: string | null;
  last_run_status: string | null;
  config?: {
    notification_title?: string;
    notification_body?: string;
  } | null;
};

type AutomationsResponse = {
  automations: Automation[];
};

export default function AutomationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedAutomation, setSelectedAutomation] = useState<Automation | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading } = useSmartQuery<AutomationsResponse>({
    queryKey: ["automations"],
    queryFn: async () => {
      const res = await apiClient.get<AutomationsResponse>("/automations");
      return res.data;
    },
  });

  const automations = data?.automations ?? [];

  const toggleMutation = useMutation({
    mutationFn: async (id: string) => {
      const current = automations.find((a) => a.id === id);
      if (!current) return;
      await apiClient.patch(`/automations/${id}`, {
        is_active: !current.is_active,
      });
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ["automations"] });
      const previous = queryClient.getQueryData<AutomationsResponse>([
        "automations",
      ]);
      queryClient.setQueryData<AutomationsResponse>(
        ["automations"],
        (old) => {
          if (!old) return old as any;
          return {
            ...old,
            automations: old.automations.map((a) =>
              a.id === id ? { ...a, is_active: !a.is_active } : a,
            ),
          };
        },
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["automations"], context.previous);
      }
      showToast("Failed to update automation", "error");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["automations"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/automations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automations"] });
      showToast("Automation deleted", "success");
    },
    onError: () => {
      showToast("Failed to delete automation", "error");
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (params: { id: string; updates: Partial<Automation> }) => {
      await apiClient.patch(`/automations/${params.id}`, params.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["automations"] });
      showToast("Automation updated", "success");
    },
    onError: () => {
      showToast("Failed to update automation", "error");
    },
  });

  const runNowMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post(`/automations/${id}/run`, {});
    },
    onSuccess: () => {
      showToast("Notification sent", "success");
    },
    onError: () => {
      showToast("Failed to run automation", "error");
    },
  });

  const handleToggle = useCallback(
    (id: string) => {
      toggleMutation.mutate(id);
    },
    [toggleMutation],
  );

  const handlePress = useCallback((id: string) => {
    const a = automations.find((x) => x.id === id) ?? null;
    if (!a) return;
    setSelectedAutomation(a);
    setSheetOpen(true);
  }, [automations]);

  const handleDelete = useCallback(
    (id: string) => {
      deleteMutation.mutate(id);
    },
    [deleteMutation],
  );

  const activeCount = useMemo(
    () => automations.filter((a) => a.is_active).length,
    [automations],
  );

  const closeSheet = () => {
    setSheetOpen(false);
    setSelectedAutomation(null);
  };

  return (
    <View className="flex-1 bg-[#0D1B2A]">
      <View className="flex-row items-center justify-between px-4 pt-10 pb-2">
        <View>
          <Text className="text-lg font-semibold text-slate-50">
            Automations
          </Text>
          <Text className="text-xs text-slate-400">
            {activeCount} active
          </Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            router.push("/(app)/chat?mode=create_automation")
          }
        >
          <Ionicons
            name="add-circle-outline"
            size={28}
            color="#e5e7eb"
          />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View className="px-4 pt-2">
          <SkeletonBox width="100%" height={100} borderRadius={16} />
          <View className="mt-3">
            <SkeletonBox width="100%" height={100} borderRadius={16} />
          </View>
          <View className="mt-3">
            <SkeletonBox width="100%" height={100} borderRadius={16} />
          </View>
        </View>
      ) : (
        <FlashList
          data={automations}
          keyExtractor={(item) => item.id}
          estimatedItemSize={100}
          contentContainerStyle={{ paddingBottom: 24, paddingTop: 8 }}
          renderItem={({ item }) => (
            <AutomationCard
              {...item}
              onToggle={handleToggle}
              onPress={handlePress}
              onDelete={handleDelete}
            />
          )}
          ListEmptyComponent={
            <View className="mt-10 items-center px-8">
              <Ionicons
                name="calendar-outline"
                size={32}
                color="#9CA3AF"
              />
              <Text className="mt-2 text-sm font-semibold text-slate-100">
                No automations yet
              </Text>
              <Text className="mt-1 text-xs text-slate-400 text-center">
                Ask the assistant to create recurring briefings, reminders, and
                nudges. They will appear here once configured.
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/(app)/chat")}
                className="mt-3 rounded-full bg-sky-500 px-4 py-2"
              >
                <Text className="text-xs font-semibold text-slate-900">
                  Open chat
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      {sheetOpen && selectedAutomation && (
        <AutomationDetailSheet
          automation={selectedAutomation}
          onClose={closeSheet}
          onSave={(updates) =>
            saveMutation.mutate({
              id: selectedAutomation.id,
              updates,
            })
          }
          onRunNow={() => runNowMutation.mutate(selectedAutomation.id)}
        />
      )}
    </View>
  );
}

