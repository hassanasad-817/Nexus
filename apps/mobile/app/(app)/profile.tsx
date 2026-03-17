import React, { memo, useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  Alert,
  Modal,
  Linking,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useAuthStore } from "@/store/auth.store";
import { getQueueStatus, getPendingRecords, getDeadLetterRecords, retryDeadLetter } from "@/sync/queue";

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

type DomainKey = "health" | "finance" | "productivity" | "news";

interface ProfileResponse {
  profile: {
    id: string;
    email: string;
    name: string;
    timezone: string;
    locale: string;
    subscription_tier: string;
    active_domain: DomainKey;
    notification_prefs?: Record<string, any>;
  };
}

interface Memory {
  _id: string;
  user_id: string;
  type: string;
  content: string;
  importance: number;
}

const DOMAINS: { key: DomainKey; label: string; description: string }[] = [
  {
    key: "health",
    label: "Health",
    description: "Sleep, activity and recovery data",
  },
  {
    key: "finance",
    label: "Finance",
    description: "Spending, subscriptions and budgets",
  },
  {
    key: "productivity",
    label: "Productivity",
    description: "Deep work, routines and focus",
  },
  {
    key: "news",
    label: "News",
    description: "Daily briefings and digests",
  },
];

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "?";
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function SectionHeader({ title }: { title: string }) {
  return (
    <View className="mt-6 mb-2 px-4">
      <Text className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </Text>
    </View>
  );
}

interface MemoryCardProps {
  id: string;
  type: string;
  content: string;
  importance: number;
  onDelete: () => void;
}

const MemoryCard = memo(
  ({ id, type, content, importance, onDelete }: MemoryCardProps) => (
    <View className="flex-row items-center justify-between border-b border-[#1f2937] py-2 last:border-b-0">
      <View className="flex-1 pr-3">
        <View className="mb-1 flex-row items-center space-x-2">
          <Text className="text-[10px] text-amber-300">
            {"★".repeat(importance || 1)}
          </Text>
          <View className="rounded-full bg-sky-600/20 px-2 py-0.5">
            <Text className="text-[10px] text-sky-200">
              {type}
            </Text>
          </View>
        </View>
        <Text className="text-xs text-slate-100">
          {content}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onDelete}
        className="ml-2 h-7 w-7 items-center justify-center rounded-full bg-[#1f2937]"
      >
        <Ionicons name="trash" size={14} color="#fca5a5" />
      </TouchableOpacity>
    </View>
  ),
  (prev, next) =>
    prev.id === next.id && prev.content === next.content,
);

interface DomainRowProps {
  domain: DomainKey;
  label: string;
  description: string;
  isActive: boolean;
  hasDivider: boolean;
  onToggle: () => void;
}

const DomainRow = memo(
  ({ label, description, isActive, hasDivider, onToggle }: DomainRowProps) => (
    <View
      className={`flex-row items-center justify-between py-2 ${
        hasDivider ? "border-t border-[#1f2937]" : ""
      }`}
    >
      <View className="flex-1 pr-4">
        <Text className="text-sm text-slate-50">{label}</Text>
        <Text className="mt-1 text-[11px] text-slate-400">
          {description}
        </Text>
      </View>
      <Switch
        value={isActive}
        onValueChange={onToggle}
      />
    </View>
  ),
);

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { logout, user } = useAuthStore();

  const [syncModalVisible, setSyncModalVisible] = useState(false);

  const {
    data: profileData,
    isLoading: profileLoading,
  } = useQuery<ProfileResponse>({
    queryKey: ["user-profile"],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/user/profile`);
      return res.data;
    },
  });

  const {
    data: memoriesData,
    refetch: refetchMemories,
    isLoading: memoriesLoading,
  } = useQuery<{ memories: Memory[] }>({
    queryKey: ["agent-memories"],
    queryFn: async () => {
      const res = await axios.get(`${API_BASE}/agent/memory`);
      return res.data;
    },
  });

  const profile = profileData?.profile;
  const notificationPrefs = profile?.notification_prefs ?? {};

  const [editingName, setEditingName] = useState<string | undefined>(
    profile?.name,
  );

  const updateProfileMutation = useMutation({
    mutationFn: async (payload: any) => {
      await axios.patch(`${API_BASE}/user/profile`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
    },
  });

  const updateDomainsMutation = useMutation({
    mutationFn: async (active_domain: DomainKey) => {
      await axios.patch(`${API_BASE}/user/domains`, { active_domain });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
    },
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(`${API_BASE}/agent/memory/${id}`);
    },
    onSuccess: () => {
      void refetchMemories();
    },
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.get(`${API_BASE}/user/export`, {
        responseType: "json",
      });
      const json = JSON.stringify(res.data, null, 2);
      const fileUri = `${FileSystem.documentDirectory}nexus-data-export.json`;
      await FileSystem.writeAsStringAsync(fileUri, json, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      }
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async (password: string) => {
      await axios.delete(`${API_BASE}/user/account`, {
        data: { password },
      });
    },
    onSuccess: async () => {
      await logout();
      router.replace("/(auth)");
    },
  });

  const [financeMeta, setFinanceMeta] = useState<{
    lastUpload?: string;
    imported?: number;
  }>({});
  const [financeUploading, setFinanceUploading] = useState(false);

  const handleNameBlur = useCallback(() => {
    if (!editingName || !profile) return;
    if (editingName.trim() === profile.name) return;
    updateProfileMutation.mutate({ name: editingName.trim() });
  }, [editingName, profile, updateProfileMutation]);

  const toggleDomain = useCallback(
    (domain: DomainKey) => {
      if (!profile) return;
      const current = profile.active_domain;
      if (current === domain) {
        Alert.alert(
          "Disable domain",
          `This will stop collecting ${domain} data. Your existing data is kept.`,
        );
        return;
      }
      updateDomainsMutation.mutate(domain);
    },
    [profile, updateDomainsMutation],
  );

  const updateNotificationPrefs = useCallback(
    (patch: Record<string, any>) => {
      const merged = { ...notificationPrefs, ...patch };
      updateProfileMutation.mutate({ notification_prefs: merged });
    },
    [notificationPrefs, updateProfileMutation],
  );

  const handleDeleteAllMemories = useCallback(() => {
    const memories = memoriesData?.memories ?? [];
    if (!memories.length) return;
    Alert.alert(
      "Clear all memories",
      "This will remove all AI memories. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            memories.forEach((m) => deleteMemoryMutation.mutate(m._id));
          },
        },
      ],
    );
  }, [memoriesData, deleteMemoryMutation]);

  const handleUploadStatement = useCallback(async () => {
    try {
      setFinanceUploading(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "application/pdf"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) {
        setFinanceUploading(false);
        return;
      }
      const asset = result.assets[0];
      const fileUri = asset.uri;
      const content = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const res = await axios.post(
        `${API_BASE}/user/finance/upload`,
        { file: content, name: asset.name },
        { headers: { "Content-Type": "application/json" } },
      );
      setFinanceMeta({
        lastUpload: new Date().toISOString(),
        imported: res.data?.imported ?? 0,
      });
      Alert.alert(
        "Upload complete",
        `${res.data?.imported ?? 0} transactions imported.`,
      );
    } catch (e: any) {
      Alert.alert("Upload failed", e?.message ?? "Unknown error");
    } finally {
      setFinanceUploading(false);
    }
  }, []);

  const handleExportData = useCallback(() => {
    exportMutation.mutate();
  }, [exportMutation]);

  const handleDeleteAccount = useCallback(() => {
    Alert.prompt?.(
      "Delete account",
      "Enter your password to confirm. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: (pw) => {
            if (!pw) return;
            deleteAccountMutation.mutate(pw);
          },
        },
      ],
      "secure-text",
    ) ??
      Alert.alert(
        "Delete account",
        "This action is not available on this platform.",
      );
  }, [deleteAccountMutation]);

  const syncStatus = getQueueStatus();
  const pendingRecords = getPendingRecords();
  const deadRecords = getDeadLetterRecords();

  const versionLabel = `${require("expo-constants").default.manifest?.version ?? "0.0.0"}`;

  const memoriesSorted = useMemo(
    () =>
      [...(memoriesData?.memories ?? [])].sort(
        (a, b) => (b.importance ?? 0) - (a.importance ?? 0),
      ),
    [memoriesData],
  );

  return (
    <View className="flex-1 bg-[#0D1B2A]">
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* User section */}
        <View className="px-4 pt-10">
          <View className="flex-row items-center">
            <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-sky-500">
              <Text className="text-lg font-semibold text-slate-900">
                {initialsFromName(profile?.name ?? user?.name ?? "")}
              </Text>
            </View>
            <View className="flex-1">
              {profileLoading ? (
                <Text className="text-base text-slate-300">Loading…</Text>
              ) : (
                <>
                  <TextInput
                    className="text-base font-semibold text-slate-50"
                    value={editingName ?? profile?.name ?? ""}
                    onChangeText={setEditingName}
                    onBlur={handleNameBlur}
                    placeholder="Your name"
                    placeholderTextColor="#9CA3AF"
                  />
                  <Text className="mt-1 text-xs text-slate-400">
                    {profile?.email ?? ""}
                  </Text>
                </>
              )}
            </View>
            {profile?.subscription_tier && (
              <View className="ml-2 rounded-full bg-emerald-500/10 px-3 py-1">
                <Text className="text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
                  {profile.subscription_tier}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* My Domains */}
        <SectionHeader title="My Domains" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          {DOMAINS.map((d, idx) => {
            const active = profile?.active_domain === d.key;
            const handleToggle = () => {
              toggleDomain(d.key);
            };
            return (
              <DomainRow
                key={d.key}
                domain={d.key}
                label={d.label}
                description={d.description}
                isActive={!!active}
                hasDivider={idx > 0}
                onToggle={handleToggle}
              />
            );
          })}
        </View>

        {/* Notification Preferences */}
        <SectionHeader title="Notification Preferences" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          <TouchableOpacity
            className="flex-row items-center justify-between py-2"
            onPress={() =>
              updateNotificationPrefs({
                briefingTime: notificationPrefs.briefingTime ?? "08:00",
              })
            }
          >
            <Text className="text-sm text-slate-50">Briefing time</Text>
            <Text className="text-xs text-slate-300">
              {notificationPrefs.briefingTime ?? "08:00"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="flex-row items-center justify-between border-t border-[#1f2937] py-2"
            onPress={() =>
              updateNotificationPrefs({
                quietFrom: notificationPrefs.quietFrom ?? "22:00",
                quietUntil: notificationPrefs.quietUntil ?? "07:00",
              })
            }
          >
            <Text className="text-sm text-slate-50">Quiet hours</Text>
            <Text className="text-xs text-slate-300">
              {notificationPrefs.quietFrom ?? "22:00"} –{" "}
              {notificationPrefs.quietUntil ?? "07:00"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="flex-row items-center justify-between border-t border-[#1f2937] py-2"
            onPress={() =>
              updateNotificationPrefs({
                style: notificationPrefs.style ?? "detailed",
              })
            }
          >
            <Text className="text-sm text-slate-50">Notification style</Text>
            <Text className="text-xs text-slate-300">
              {notificationPrefs.style ?? "Detailed"}
            </Text>
          </TouchableOpacity>

          <View className="flex-row items-center justify-between border-t border-[#1f2937] py-2">
            <View className="flex-1 pr-4">
              <Text className="text-sm text-slate-50">
                Allow urgent alerts to bypass quiet hours
              </Text>
            </View>
            <Switch
              value={!!notificationPrefs.allowUrgentBypass}
              onValueChange={(v) =>
                updateNotificationPrefs({ allowUrgentBypass: v })
              }
            />
          </View>
        </View>

        {/* What Nexus knows */}
        <SectionHeader
          title={`What Nexus Knows (${memoriesSorted.length} memories)`}
        />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          {memoriesLoading ? (
            <Text className="py-2 text-xs text-slate-400">Loading…</Text>
          ) : memoriesSorted.length === 0 ? (
            <Text className="py-2 text-xs text-slate-400">
              No AI memories stored yet.
            </Text>
          ) : (
            memoriesSorted.map((m) => {
              const handleDelete = () => {
                deleteMemoryMutation.mutate(m._id);
              };
              return (
                <MemoryCard
                  key={m._id}
                  id={m._id}
                  type={m.type}
                  content={m.content}
                  importance={m.importance}
                  onDelete={handleDelete}
                />
              );
            })
          )}
          {memoriesSorted.length > 0 && (
            <TouchableOpacity
              onPress={handleDeleteAllMemories}
              className="mt-3 items-center rounded-full bg-rose-600/10 px-3 py-1.5"
            >
              <Text className="text-[11px] font-semibold text-rose-400">
                Clear all memories
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Permissions */}
        <SectionHeader title="Permissions" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          {[
            "Health Data",
            "Notifications",
            "Location",
            "Screen Time",
          ].map((label, idx) => {
            const isScreenTime = label === "Screen Time";
            const grantedLabel = isScreenTime && Platform.OS === "ios"
              ? "iOS only"
              : "Not checked";
            const badgeColor =
              isScreenTime && Platform.OS === "ios"
                ? "bg-slate-600"
                : "bg-rose-500";
            return (
              <TouchableOpacity
                key={label}
                onPress={() => Linking.openSettings()}
                className={`flex-row items-center justify-between py-2 ${
                  idx > 0 ? "border-t border-[#1f2937]" : ""
                }`}
              >
                <Text className="text-sm text-slate-50">{label}</Text>
                <View className={`rounded-full px-2 py-0.5 ${badgeColor}`}>
                  <Text className="text-[10px] text-slate-100">
                    {badgeColor === "bg-rose-500"
                      ? "Not granted"
                      : grantedLabel}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Finance */}
        {profile?.active_domain === "finance" && (
          <>
            <SectionHeader title="Finance" />
            <View className="rounded-2xl bg-[#111827] px-4 py-3">
              <TouchableOpacity
                disabled={financeUploading}
                onPress={handleUploadStatement}
                className={`mb-2 items-center rounded-full py-2.5 ${
                  financeUploading ? "bg-slate-600/60" : "bg-sky-500"
                }`}
              >
                <Text
                  className={`text-sm font-semibold ${
                    financeUploading ? "text-slate-300" : "text-slate-900"
                  }`}
                >
                  {financeUploading
                    ? "Uploading…"
                    : "Upload Bank Statement"}
                </Text>
              </TouchableOpacity>
              {financeMeta.lastUpload && (
                <Text className="text-xs text-slate-300">
                  Last upload: {new Date(financeMeta.lastUpload).toLocaleString()}
                  {financeMeta.imported
                    ? ` · ${financeMeta.imported} transactions parsed`
                    : ""}
                </Text>
              )}
            </View>
          </>
        )}

        {/* Sync status */}
        <SectionHeader title="Sync Status" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          <TouchableOpacity
            onPress={() => setSyncModalVisible(true)}
            className="flex-row items-center justify-between py-2"
          >
            <Text className="text-sm text-slate-50">Sync Queue</Text>
            <View className="flex-row items-center space-x-2">
              <Text className="text-xs text-slate-300">
                {syncStatus.pending} pending
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color="#9CA3AF"
              />
            </View>
          </TouchableOpacity>
        </View>

        {/* Data & Privacy */}
        <SectionHeader title="Data & Privacy" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          <TouchableOpacity
            onPress={handleExportData}
            className="flex-row items-center justify-between py-2"
          >
            <Text className="text-sm text-slate-50">Export my data</Text>
            {exportMutation.isPending && (
              <ActivityIndicator size="small" color="#9CA3AF" />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDeleteAccount}
            className="mt-2 flex-row items-center justify-between border-t border-[#1f2937] py-2"
          >
            <Text className="text-sm text-rose-400">Delete my account</Text>
            {deleteAccountMutation.isPending && (
              <ActivityIndicator size="small" color="#fca5a5" />
            )}
          </TouchableOpacity>
        </View>

        {/* App info footer */}
        <View className="mt-8 items-center px-4">
          <Text className="text-xs text-slate-500">
            Version {versionLabel}
          </Text>
          <TouchableOpacity
            className="mt-1"
            onPress={() =>
              Linking.openURL("mailto:feedback@nexus.app?subject=Nexus feedback")
            }
          >
            <Text className="text-xs font-semibold text-sky-400">
              Send feedback
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Sync queue modal */}
      <Modal
        visible={syncModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSyncModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View className="max-h-[70%] w-full rounded-2xl bg-[#111827] px-4 py-4">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-slate-50">
                Sync Queue
              </Text>
              <TouchableOpacity
                onPress={() => setSyncModalVisible(false)}
              >
                <Ionicons name="close" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
            <Text className="mb-1 text-xs text-slate-300">
              Pending: {pendingRecords.length}
            </Text>
            <Text className="mb-3 text-xs text-slate-300">
              Dead letters: {deadRecords.length}
            </Text>
            <ScrollView className="mb-3">
              {pendingRecords.map((r) => (
                <View
                  key={r.id}
                  className="mb-1 rounded-lg bg-[#020617] px-3 py-2"
                >
                  <Text className="text-[11px] text-slate-100">
                    {r.id} · {r.type}
                  </Text>
                  <Text className="text-[10px] text-slate-400">
                    Attempts: {r.attempts} · Created:{" "}
                    {new Date(r.created_at).toLocaleString()}
                  </Text>
                </View>
              ))}
              {deadRecords.map((r) => (
                <View
                  key={r.id}
                  className="mb-1 rounded-lg bg-rose-950 px-3 py-2"
                >
                  <Text className="text-[11px] text-rose-100">
                    {r.id} · {r.type}
                  </Text>
                  <Text className="text-[10px] text-rose-300">
                    Error: {r.error ?? "Unknown"}
                  </Text>
                  <TouchableOpacity
                    onPress={() => retryDeadLetter(r.id)}
                    className="mt-1 self-start rounded-full bg-rose-500/20 px-2 py-0.5"
                  >
                    <Text className="text-[10px] font-semibold text-rose-200">
                      Retry
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity
              onPress={() => {
                setSyncModalVisible(false);
                // best-effort: import triggerSync lazily to avoid circular
                import("@/sync/worker").then((m) => m.triggerSync());
              }}
              className="items-center rounded-full bg-sky-500 py-2"
            >
              <Text className="text-xs font-semibold text-slate-900">
                Force sync now
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

