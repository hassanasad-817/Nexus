import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  Modal,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import axios from "axios";
import { showToast } from "@/components/Toast";
import { useRouter } from "expo-router";
import { useOnboardingStore } from "@/store/onboarding.store";
import { createStorage } from "@/utils/storage";
import { useAuthStore } from "@/store/auth.store";
import { env } from "@/config/env";
import { useTheme } from "@/theme/ThemeContext";

const API_BASE = env.apiUrl;

function TimeBadge({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        borderRadius: 9999,
        backgroundColor: colors.surfaceSecondary,
        paddingHorizontal: 16,
        paddingVertical: 8,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function TimeSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { colors } = useTheme();
  function step(deltaMinutes: number) {
    const [h, m] = value.split(":").map((v) => parseInt(v, 10) || 0);
    const total = (h * 60 + m + deltaMinutes + 24 * 60) % (24 * 60);
    const nh = Math.floor(total / 60)
      .toString()
      .padStart(2, "0");
    const nm = (total % 60).toString().padStart(2, "0");
    onChange(`${nh}:${nm}`);
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <TouchableOpacity
        style={{
          height: 32,
          width: 32,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          backgroundColor: colors.surfaceSecondary,
        }}
        onPress={() => step(-30)}
      >
        <Text style={{ fontSize: 18, color: colors.textPrimary }}>-</Text>
      </TouchableOpacity>
      <TimeBadge label={value} onPress={() => step(30)} />
      <TouchableOpacity
        style={{
          height: 32,
          width: 32,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          backgroundColor: colors.surfaceSecondary,
        }}
        onPress={() => step(30)}
      >
        <Text style={{ fontSize: 18, color: colors.textPrimary }}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { accessToken } = useAuthStore();
  const {
    selectedDomains,
    goals,
    notificationPrefs,
    setNotificationPrefs,
    complete,
  } = useOnboardingStore();

  const [style, setStyle] = useState(notificationPrefs.style);
  const [briefingTime, setBriefingTime] = useState(
    notificationPrefs.briefingTime,
  );
  const [quietFrom, setQuietFrom] = useState(notificationPrefs.quietFrom);
  const [quietUntil, setQuietUntil] = useState(notificationPrefs.quietUntil);
  const [urgent, setUrgent] = useState(notificationPrefs.allowUrgentBypass);
  const [loading, setLoading] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);

  async function onGetStarted() {
    if (!accessToken) return;
    setLoading(true);
    try {
      const client = axios.create({
        baseURL: API_BASE,
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      // Send all selected domains together, not one-by-one
      if (selectedDomains.length) {
        await client.patch("/user/domains", { active_domains: selectedDomains });
      }

      const goalPayloads: { domain: string; title: string }[] = [];
      if (goals.healthPrimary) {
        goalPayloads.push({
          domain: "health",
          title: goals.healthPrimary,
        });
      }
      if (goals.financePrimary) {
        goalPayloads.push({
          domain: "finance",
          title: goals.financePrimary,
        });
      }
      if (goals.productivityPrimary) {
        goalPayloads.push({
          domain: "productivity",
          title: goals.productivityPrimary,
        });
      }

      for (const g of goalPayloads) {
        await client.post("/user/goals", {
          domain: g.domain,
          title: g.title,
        });
      }

      const prefs = {
        briefingTime,
        quietFrom,
        quietUntil,
        style,
        allowUrgentBypass: urgent,
      };

      const profileBody: Record<string, unknown> = {
        notification_prefs: prefs,
      };
      if (
        goals.height_cm != null &&
        Number.isFinite(goals.height_cm)
      ) {
        profileBody.height_cm = goals.height_cm;
      }
      if (
        goals.weight_kg != null &&
        Number.isFinite(goals.weight_kg)
      ) {
        profileBody.weight_kg = goals.weight_kg;
      }

      await client.patch("/user/profile", profileBody);

      setNotificationPrefs(prefs);
      complete();
      const appStorage = createStorage("app");
      appStorage.set("onboarding:complete", true);
      router.replace("/(app)");
    } catch (e: any) {
      const msg =
        e?.response?.data?.error ??
        (e?.code === "ERR_NETWORK" ? "Cannot reach server. Check your connection." : e?.message ?? "Something went wrong");
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  function closeWelcome() {
    setShowWelcome(false);
    router.replace("/(app)");
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingHorizontal: 24, paddingTop: 32 }}>
      <Animated.View entering={FadeInUp.springify()}>
        <Text style={{ fontSize: 20, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 }}>
          When should we reach you?
        </Text>
        <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 24 }}>
          We’ll keep things focused and respectful of your time.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(50).springify()} className="mb-6">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
          Daily briefing time
        </Text>
        <TimeSelector value={briefingTime} onChange={setBriefingTime} />
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(100).springify()} className="mb-6">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
          Quiet hours
        </Text>
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="mb-1 text-xs text-slate-400">From</Text>
            <TimeSelector value={quietFrom} onChange={setQuietFrom} />
          </View>
          <View>
            <Text className="mb-1 text-xs text-slate-400">Until</Text>
            <TimeSelector value={quietUntil} onChange={setQuietUntil} />
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(150).springify()} className="mb-6">
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
          Notification style
        </Text>
        <View style={{ gap: 12 }}>
          {[
            {
              key: "summary",
              title: "Summary only",
              body: "One paragraph, the key facts.",
            },
            {
              key: "detailed",
              title: "Detailed",
              body: "Full breakdown with numbers.",
            },
            {
              key: "minimal",
              title: "Minimal",
              body: "Short alerts only.",
            },
          ].map((opt) => {
            const active = style === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setStyle(opt.key as any)}
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  backgroundColor: active ? colors.accentLight : colors.surfaceSecondary,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
                  {opt.title}
                </Text>
                <Text style={{ marginTop: 4, fontSize: 12, color: colors.textSecondary }}>
                  {opt.body}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(200).springify()} className="mb-8">
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderRadius: 16,
            backgroundColor: colors.surfaceSecondary,
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <View className="flex-1 pr-3">
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
              Allow urgent alerts
            </Text>
            <Text style={{ marginTop: 4, fontSize: 12, color: colors.textSecondary }}>
              Let critical notifications bypass quiet hours.
            </Text>
          </View>
          <Switch value={urgent} onValueChange={setUrgent} />
        </View>
      </Animated.View>

      <TouchableOpacity
        disabled={loading}
        onPress={onGetStarted}
        style={{
          marginBottom: 32,
          alignItems: "center",
          borderRadius: 9999,
          paddingVertical: 12,
          backgroundColor: loading ? colors.surfaceTertiary : colors.accent,
        }}
      >
        <Text
          style={{
            fontWeight: "600",
            color: loading ? colors.textTertiary : colors.textInverse,
          }}
        >
          {loading ? "Saving your preferences…" : "Get started"}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={showWelcome}
        transparent
        animationType="fade"
        onRequestClose={closeWelcome}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View
            style={{
              width: "100%",
              borderRadius: 16,
              backgroundColor: colors.surfaceSecondary,
              paddingHorizontal: 20,
              paddingVertical: 24,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.textPrimary, marginBottom: 8 }}>
              Welcome to Nexus
            </Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 16 }}>
              I’ll start tracking the signals you’ve chosen and surface a daily
              briefing that keeps you in control without overwhelming you.
            </Text>
            <TouchableOpacity
              style={{
                marginTop: 8,
                alignItems: "center",
                borderRadius: 9999,
                backgroundColor: colors.accent,
                paddingVertical: 10,
              }}
              onPress={closeWelcome}
            >
              <Text style={{ fontWeight: "600", color: colors.textInverse }}>
                Start exploring
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

