import { useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useOnboardingStore, type Domain } from "@/store/onboarding.store";

function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      className={`mr-2 mb-2 rounded-full px-3 py-1.5 ${
        selected ? "bg-sky-500" : "bg-[#1B263B]"
      }`}
    >
      <Text
        className={`text-xs ${
          selected ? "text-slate-900 font-semibold" : "text-slate-100"
        }`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const HEALTH_OPTIONS = [
  "Lose weight",
  "Improve sleep",
  "Be more active",
  "Reduce stress",
];
const FINANCE_OPTIONS = [
  "Save a target amount",
  "Cut spending",
  "Track where money goes",
  "Eliminate debt",
];
const PRODUCTIVITY_OPTIONS = [
  "Morning routine",
  "Deep work",
  "Habit consistency",
  "Task follow-through",
];
const NEWS_TOPICS = [
  "Tech",
  "Business",
  "Sports",
  "Politics",
  "Science",
  "Health",
  "Finance",
  "Local",
];

export default function GoalsScreen() {
  const router = useRouter();
  const { selectedDomains, goals, setGoals, nextStep } = useOnboardingStore();

  const [healthPrimary, setHealthPrimary] = useState(
    goals.healthPrimary ?? "",
  );
  const [financePrimary, setFinancePrimary] = useState(
    goals.financePrimary ?? "",
  );
  const [financeAmount, setFinanceAmount] = useState(
    goals.financeTargetAmount ? String(goals.financeTargetAmount) : "",
  );
  const [financeDate, setFinanceDate] = useState(
    goals.financeTargetDate ?? "",
  );
  const [productivityPrimary, setProductivityPrimary] = useState(
    goals.productivityPrimary ?? "",
  );
  const [newsTopics, setNewsTopics] = useState<string[]>(
    goals.newsTopics ?? [],
  );

  const hasFinanceAmount = financePrimary === "Save a target amount";

  function toggleTopic(topic: string) {
    setNewsTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    );
  }

  function onContinue() {
    setGoals({
      healthPrimary,
      financePrimary,
      financeTargetAmount: financeAmount ? Number(financeAmount) : undefined,
      financeTargetDate: financeDate || undefined,
      productivityPrimary,
      newsTopics,
    });
    nextStep();
    router.push("/(onboarding)/notifications");
  }

  const showHealth = selectedDomains.includes("health");
  const showFinance = selectedDomains.includes("finance");
  const showProductivity = selectedDomains.includes("productivity");
  const showNews = selectedDomains.includes("news");

  return (
    <ScrollView className="flex-1 bg-[#0D1B2A]" contentContainerStyle={{ paddingBottom: 40 }}>
      <View className="px-6 pt-8">
        <Text className="text-xl font-semibold text-slate-50 mb-1">
          Shape your goals
        </Text>
        <Text className="text-sm text-slate-300 mb-6">
          We’ll use these to personalise suggestions and automations.
        </Text>
      </View>

      {showHealth && (
        <Animated.View entering={FadeInUp.delay(50).springify()} className="px-6 mb-6">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
            Health
          </Text>
          <Text className="mb-3 text-sm text-slate-200">
            What is your primary health goal?
          </Text>
          <View className="flex-row flex-wrap">
            {HEALTH_OPTIONS.map((opt) => (
              <Pill
                key={opt}
                label={opt}
                selected={healthPrimary === opt}
                onPress={() => setHealthPrimary(opt)}
              />
            ))}
          </View>
        </Animated.View>
      )}

      {showFinance && (
        <Animated.View entering={FadeInUp.delay(100).springify()} className="px-6 mb-6">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
            Finance
          </Text>
          <Text className="mb-3 text-sm text-slate-200">
            What is your financial goal?
          </Text>
          <View className="flex-row flex-wrap mb-3">
            {FINANCE_OPTIONS.map((opt) => (
              <Pill
                key={opt}
                label={opt}
                selected={financePrimary === opt}
                onPress={() => setFinancePrimary(opt)}
              />
            ))}
          </View>

          {hasFinanceAmount && (
            <Animated.View entering={FadeInUp.springify()} className="mt-2">
              <Text className="mb-1 text-xs font-medium text-slate-300">
                Target amount
              </Text>
              <TextInput
                className="mb-3 rounded-lg bg-[#1B263B] px-4 py-2 text-slate-50"
                placeholder="e.g. 5000"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                value={financeAmount}
                onChangeText={setFinanceAmount}
              />
              <Text className="mb-1 text-xs font-medium text-slate-300">
                Deadline (YYYY-MM-DD)
              </Text>
              <TextInput
                className="rounded-lg bg-[#1B263B] px-4 py-2 text-slate-50"
                placeholder="e.g. 2026-12-31"
                placeholderTextColor="#9CA3AF"
                value={financeDate}
                onChangeText={setFinanceDate}
              />
            </Animated.View>
          )}
        </Animated.View>
      )}

      {showProductivity && (
        <Animated.View entering={FadeInUp.delay(150).springify()} className="px-6 mb-6">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
            Productivity
          </Text>
          <Text className="mb-3 text-sm text-slate-200">
            What do you most want to improve?
          </Text>
          <View className="flex-row flex-wrap">
            {PRODUCTIVITY_OPTIONS.map((opt) => (
              <Pill
                key={opt}
                label={opt}
                selected={productivityPrimary === opt}
                onPress={() => setProductivityPrimary(opt)}
              />
            ))}
          </View>
        </Animated.View>
      )}

      {showNews && (
        <Animated.View entering={FadeInUp.delay(200).springify()} className="px-6 mb-6">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
            News & topics
          </Text>
          <Text className="mb-3 text-sm text-slate-200">
            Which topics interest you?
          </Text>
          <View className="flex-row flex-wrap">
            {NEWS_TOPICS.map((opt) => (
              <Pill
                key={opt}
                label={opt}
                selected={newsTopics.includes(opt)}
                onPress={() => toggleTopic(opt)}
              />
            ))}
          </View>
        </Animated.View>
      )}

      <View className="px-6 mt-2 mb-8">
        <TouchableOpacity
          className="items-center rounded-full bg-sky-500 py-3"
          onPress={onContinue}
        >
          <Text className="font-semibold text-slate-900">Continue</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

