import { memo, useCallback, useEffect, useMemo, useState } from "react";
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
import { useRouter, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth.store";
import { getQueueStatus, getPendingRecords, getDeadLetterRecords, retryDeadLetter } from "@/sync/queue";
import apiClient from "@/api/client";
import { requestHealthPermissions } from "@/health/health.service";
import { getMMKVStorage } from "@/utils/mmkv";
import { useTheme } from "@/theme/ThemeContext";

type DomainKey = "health" | "finance" | "productivity" | "news";

interface ProfileResponse {
  profile: {
    id: string;
    email: string;
    name: string;
    timezone: string;
    locale: string;
    subscription_tier: string;
    active_domains: DomainKey[];
    active_domain?: DomainKey; // Backward compatibility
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
  ({ id: _memoryId, type, content, importance, onDelete }: MemoryCardProps) => (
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

function DeviceIntegrations({
  onOpenSyncModal,
}: {
  onOpenSyncModal: () => void;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const [, setBump] = useState(0);

  useEffect(() => {
    const sub = navigation.addListener("focus", () => {
      setBump((x) => x + 1);
    });
    return sub;
  }, [navigation]);

  const defaultStorage = useMemo(() => getMMKVStorage(), []);
  const placesStorage = useMemo(() => getMMKVStorage({ id: "places" }), []);

  const healthLastSync = defaultStorage.getString("health:last_sync");
  const stepsRaw = defaultStorage.getString("health:today_steps");
  const stepsDisplay = stepsRaw ?? "--";
  const connectedHealth = !!healthLastSync;

  const placesRaw = placesStorage.getString("places:dict");
  let placesCount = 0;
  try {
    if (placesRaw) {
      placesCount = Object.keys(JSON.parse(placesRaw) as Record<string, unknown>)
        .length;
    }
  } catch {
    placesCount = 0;
  }

  const syncStatus = getQueueStatus();
  const syncOk = syncStatus.pending === 0 && syncStatus.failed === 0;

  const lastSyncLabel = healthLastSync
    ? new Date(healthLastSync).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const onHealthPress = () => {
    if (connectedHealth) {
      Alert.alert("Health data syncing automatically");
      return;
    }
    Alert.alert(
      "Health permissions",
      "Grant Health access in Settings so Nexus can read steps, sleep, and activity. Open Settings → Apps → Nexus → Permissions.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          onPress: () => {
            void requestHealthPermissions();
          },
        },
      ],
    );
  };

  const rowStyle = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 12,
  };

  return (
    <View>
      <TouchableOpacity style={rowStyle} onPress={onHealthPress}>
        <Ionicons
          name="heart-outline"
          size={22}
          color={connectedHealth ? colors.error : colors.textTertiary}
        />
        <View className="mx-3 flex-1">
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            Health Data
          </Text>
          <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>
            {connectedHealth
              ? `Last sync · ${lastSyncLabel}`
              : "Connect to sync health metrics"}
          </Text>
        </View>
        {connectedHealth ? (
          <View
            style={{ borderRadius: 999, backgroundColor: colors.success, paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#FFFFFF" }}>
              Connected
            </Text>
          </View>
        ) : (
          <View
            style={{ borderRadius: 999, backgroundColor: colors.error, paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 11, fontWeight: "600", color: "#FFFFFF" }}>
              Not connected
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={rowStyle}
        onPress={() => router.push("/(app)/stats")}
      >
        <Ionicons
          name="walk-outline"
          size={22}
          color={stepsDisplay !== "--" ? colors.success : colors.textTertiary}
        />
        <View className="mx-3 flex-1">
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            Steps Today
          </Text>
          <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>
            {stepsDisplay !== "--"
              ? "Today’s step count from device"
              : "No step data yet"}
          </Text>
        </View>
        <Text style={{ fontSize: 15, fontWeight: "600", color: colors.textPrimary }}>
          {stepsDisplay}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={rowStyle}
        onPress={() => router.push("/(app)/places")}
      >
        <Ionicons
          name="location-outline"
          size={22}
          color={placesCount > 0 ? colors.news : colors.textTertiary}
        />
        <View className="mx-3 flex-1">
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            Location & Places
          </Text>
          <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>
            {placesCount > 0
              ? `${placesCount} saved place${placesCount === 1 ? "" : "s"}`
              : "Label frequent locations for automations"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={rowStyle}
        onPress={() => Linking.openSettings()}
      >
        <Ionicons name="notifications-outline" size={22} color={colors.accent} />
        <View className="mx-3 flex-1">
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            Notifications
          </Text>
          <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>
            System alert and badge settings
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      </TouchableOpacity>

      <TouchableOpacity style={[rowStyle, { borderBottomWidth: 0 }]} onPress={onOpenSyncModal}>
        <Ionicons
          name="cloud-outline"
          size={22}
          color={syncOk ? colors.success : colors.textTertiary}
        />
        <View className="mx-3 flex-1">
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            Sync queue
          </Text>
          <Text style={{ marginTop: 2, fontSize: 13, color: colors.textSecondary }}>
            {syncStatus.failed > 0
              ? `${syncStatus.failed} failed · ${syncStatus.pending} pending`
              : syncStatus.pending > 0
                ? `${syncStatus.pending} pending`
                : "Up to date"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

export default function ProfileScreen() {
  const { colors, mode, setMode } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { logout, user } = useAuthStore();

  const [syncModalVisible, setSyncModalVisible] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const {
    data: profileData,
    isLoading: profileLoading,
  } = useQuery<ProfileResponse>({
    queryKey: ["user-profile"],
    queryFn: async () => {
      const res = await apiClient.get<ProfileResponse>("/user/profile");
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
      const res = await apiClient.get<{ memories: Memory[] }>("/agent/memory");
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
      await apiClient.patch("/user/profile", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
    },
  });

  const updateDomainsMutation = useMutation({
    mutationFn: async (active_domains: DomainKey[]) => {
      await apiClient.patch("/user/domains", { active_domains });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile"] });
    },
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/agent/memory/${id}`);
    },
    onSuccess: () => {
      void refetchMemories();
    },
  });

  const exportMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.get("/user/export", {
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
      await apiClient.delete("/user/account", {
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
      const currentDomains = Array.isArray(profile.active_domains)
        ? profile.active_domains
        : profile.active_domain
        ? [profile.active_domain as DomainKey]
        : [];

      let updated: DomainKey[];
      if (currentDomains.includes(domain)) {
        // Removing domain — but require at least one to remain
        updated = currentDomains.filter((d) => d !== domain);
        if (updated.length === 0) {
          Alert.alert(
            "Keep at least one domain",
            `You must have at least one active domain.`,
          );
          return;
        }
      } else {
        // Adding domain
        updated = [...currentDomains, domain];
      }

      updateDomainsMutation.mutate(updated);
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
      const res = await apiClient.post("/user/finance/upload", {
        file: content,
        name: asset.name,
      });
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
    setShowDeleteModal(true);
  }, []);

  const handleCancelDeleteAccount = useCallback(() => {
    setShowDeleteModal(false);
    setDeletePassword("");
  }, []);

  const handleConfirmDeleteAccount = useCallback(() => {
    const pw = deletePassword.trim();
    setShowDeleteModal(false);
    setDeletePassword("");
    if (!pw) return;
    deleteAccountMutation.mutate(pw);
  }, [deletePassword, deleteAccountMutation]);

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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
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
                    placeholderTextColor={colors.textTertiary}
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

        <SectionHeader title="Appearance" />
        <View className="mb-3 flex-row gap-2 px-4">
          {(
            [
              { m: "light" as const, label: "Light", icon: "sunny-outline" as const },
              { m: "dark" as const, label: "Dark", icon: "moon-outline" as const },
              {
                m: "system" as const,
                label: "System",
                icon: "phone-portrait-outline" as const,
              },
            ] as const
          ).map(({ m, label, icon }) => {
            const selected = mode === m;
            return (
              <TouchableOpacity
                key={m}
                onPress={() => setMode(m)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 6,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: selected ? colors.accent : "transparent",
                  backgroundColor: selected
                    ? colors.accentLight
                    : colors.surfaceSecondary,
                  alignItems: "center",
                }}
              >
                {selected ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.accent}
                    style={{ position: "absolute", top: 6, right: 6 }}
                  />
                ) : null}
                <Ionicons name={icon} size={22} color={colors.textPrimary} />
                <Text
                  style={{
                    marginTop: 6,
                    fontSize: 11,
                    fontWeight: "600",
                    color: colors.textPrimary,
                  }}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* My Domains */}
        <SectionHeader title="My Domains" />
        <View className="rounded-2xl bg-[#111827] px-4 py-2">
          {DOMAINS.map((d, idx) => {
            const activeDomains = Array.isArray(profile?.active_domains)
              ? profile.active_domains
              : profile?.active_domain
              ? [profile.active_domain as DomainKey]
              : [];
            const isActive = activeDomains.includes(d.key);
            const handleToggle = () => {
              toggleDomain(d.key);
            };
            return (
              <DomainRow
                key={d.key}
                domain={d.key}
                label={d.label}
                description={d.description}
                isActive={!!isActive}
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

        {/* Device & Data */}
        <SectionHeader title="Device & Data" />
        <View className="rounded-2xl bg-[#F5F7FA] px-4 py-1">
          <DeviceIntegrations
            onOpenSyncModal={() => setSyncModalVisible(true)}
          />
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
        {(() => {
          const activeDomains = Array.isArray(profile?.active_domains)
            ? profile.active_domains
            : profile?.active_domain
            ? [profile.active_domain as DomainKey]
            : [];
          return activeDomains.includes("finance");
        })() && (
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

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={handleCancelDeleteAccount}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 24,
              width: "85%",
            }}
          >
            <Text
              style={{
                fontSize: 18,
                fontWeight: "bold",
                color: colors.textPrimary,
                marginBottom: 8,
              }}
            >
              Delete Account
            </Text>
            <Text
              style={{
                fontSize: 14,
                color: colors.textSecondary,
                marginBottom: 16,
              }}
            >
              Enter your password to confirm. This cannot be undone.
            </Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 10,
                height: 48,
                paddingHorizontal: 12,
                fontSize: 16,
                color: colors.textPrimary,
                backgroundColor: colors.surfaceSecondary,
              }}
              secureTextEntry
              placeholder="Your password"
              placeholderTextColor={colors.textTertiary}
              value={deletePassword}
              onChangeText={setDeletePassword}
            />
            <View
              style={{
                flexDirection: "row",
                marginTop: 16,
              }}
            >
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  justifyContent: "center",
                  alignItems: "center",
                  marginRight: 6,
                }}
                onPress={handleCancelDeleteAccount}
              >
                <Text style={{ fontSize: 15, color: colors.textSecondary }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: colors.error,
                  justifyContent: "center",
                  alignItems: "center",
                  marginLeft: 6,
                }}
                onPress={handleConfirmDeleteAccount}
              >
                <Text
                  style={{ fontSize: 15, color: "#FFFFFF", fontWeight: "bold" }}
                >
                  Delete
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

