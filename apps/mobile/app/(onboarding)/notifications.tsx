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
import { useRouter } from "expo-router";
import { useOnboardingStore } from "@/store/onboarding.store";
import { MMKV } from "react-native-mmkv";
import { useAuthStore } from "@/store/auth.store";

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

function TimeBadge({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      className="rounded-full bg-[#1B263B] px-4 py-2"
    >
      <Text className="text-sm font-semibold text-slate-100">{label}</Text>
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
    <View className="flex-row items-center space-x-3">
      <TouchableOpacity
        className="h-8 w-8 items-center justify-center rounded-full bg-[#1B263B]"
        onPress={() => step(-30)}
      >
        <Text className="text-lg text-slate-100">-</Text>
      </TouchableOpacity>
      <TimeBadge label={value} onPress={() => step(30)} />
      <TouchableOpacity
        className="h-8 w-8 items-center justify-center rounded-full bg-[#1B263B]"
        onPress={() => step(30)}
      >
        <Text className="text-lg text-slate-100">+</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function NotificationsScreen() {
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

      if (selectedDomains.length) {
        // Use the last-selected as active domain
        const active = selectedDomains[selectedDomains.length - 1];
        await client.patch("/user/domains", { active_domain: active });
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

      await client.patch("/user/profile", {
        notification_prefs: prefs,
      });

      setNotificationPrefs(prefs);
      complete();
      const storage = new MMKV();
      storage.set("onboarding:complete", true);
      router.replace("/(app)");
    } catch {
      // TODO: surface error toast
    } finally {
      setLoading(false);
    }
  }

  function closeWelcome() {
    setShowWelcome(false);
    router.replace("/(app)");
  }

  return (
    <View className="flex-1 bg-[#0D1B2A] px-6 pt-8">
      <Animated.View entering={FadeInUp.springify()}>
        <Text className="text-xl font-semibold text-slate-50 mb-1">
          When should we reach you?
        </Text>
        <Text className="text-sm text-slate-300 mb-6">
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
        <View className="space-y-3">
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
                className={`rounded-2xl border px-4 py-3 ${
                  active
                    ? "border-sky-400 bg-sky-900/40"
                    : "border-slate-700 bg-[#1B263B]"
                }`}
              >
                <Text className="text-sm font-semibold text-slate-50">
                  {opt.title}
                </Text>
                <Text className="mt-1 text-xs text-slate-300">
                  {opt.body}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(200).springify()} className="mb-8">
        <View className="flex-row items-center justify-between rounded-2xl bg-[#1B263B] px-4 py-3">
          <View className="flex-1 pr-3">
            <Text className="text-sm font-semibold text-slate-50">
              Allow urgent alerts
            </Text>
            <Text className="mt-1 text-xs text-slate-300">
              Let critical notifications bypass quiet hours.
            </Text>
          </View>
          <Switch value={urgent} onValueChange={setUrgent} />
        </View>
      </Animated.View>

      <TouchableOpacity
        disabled={loading}
        onPress={onGetStarted}
        className={`mb-8 items-center rounded-full py-3 ${
          loading ? "bg-slate-600/60" : "bg-sky-500"
        }`}
      >
        <Text
          className={`font-semibold ${
            loading ? "text-slate-400" : "text-slate-900"
          }`}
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
          <View className="w-full rounded-2xl bg-[#1B263B] px-5 py-6">
            <Text className="text-lg font-semibold text-slate-50 mb-2">
              Welcome to Nexus
            </Text>
            <Text className="text-sm text-slate-200 mb-4">
              I’ll start tracking the signals you’ve chosen and surface a daily
              briefing that keeps you in control without overwhelming you.
            </Text>
            <TouchableOpacity
              className="mt-2 items-center rounded-full bg-sky-500 py-2.5"
              onPress={closeWelcome}
            >
              <Text className="font-semibold text-slate-900">
                Start exploring
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

