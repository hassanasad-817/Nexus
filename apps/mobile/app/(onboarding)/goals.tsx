import { useState, useMemo } from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useOnboardingStore } from "@/store/onboarding.store";
import { useTheme } from "@/theme/ThemeContext";

function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        marginRight: 8,
        marginBottom: 8,
        borderRadius: 9999,
        paddingHorizontal: 12,
        paddingVertical: 6,
        backgroundColor: selected ? colors.accent : colors.surfaceSecondary,
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: selected ? "600" : "400",
          color: selected ? colors.textInverse : colors.textPrimary,
        }}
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
  const { colors } = useTheme();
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

  const [heightMetric, setHeightMetric] = useState(true);
  const [heightCmStr, setHeightCmStr] = useState(
    goals.height_cm != null ? String(goals.height_cm) : "",
  );
  const [heightFeetStr, setHeightFeetStr] = useState("");
  const [heightInchesStr, setHeightInchesStr] = useState("");
  const [weightMetric, setWeightMetric] = useState(true);
  const [weightStr, setWeightStr] = useState(
    goals.weight_kg != null ? String(goals.weight_kg) : "",
  );

  const hasFinanceAmount = financePrimary === "Save a target amount";

  const showHealth = selectedDomains.includes("health");
  const showFinance = selectedDomains.includes("finance");
  const showProductivity = selectedDomains.includes("productivity");
  const showNews = selectedDomains.includes("news");

  function toggleTopic(topic: string) {
    setNewsTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    );
  }

  function parseHeightWeight(): { height_cm?: number; weight_kg?: number } {
    let height_cm: number | undefined;
    if (heightMetric) {
      const v = parseFloat(heightCmStr.replace(",", "."));
      if (!Number.isNaN(v) && v >= 50 && v <= 260) {
        height_cm = Math.round(v * 10) / 10;
      }
    } else {
      const ft = parseInt(heightFeetStr, 10);
      const inch = parseFloat(heightInchesStr.replace(",", "."));
      if (
        !Number.isNaN(ft) &&
        !Number.isNaN(inch) &&
        ft >= 0 &&
        ft <= 9 &&
        inch >= 0 &&
        inch < 12
      ) {
        const totalIn = ft * 12 + inch;
        if (totalIn > 0) {
          height_cm = Math.round(totalIn * 2.54 * 10) / 10;
        }
      }
    }

    let weight_kg: number | undefined;
    const wTrim = weightStr.trim();
    if (wTrim.length) {
      const w = parseFloat(wTrim.replace(",", "."));
      if (!Number.isNaN(w) && w > 0) {
        weight_kg = weightMetric
          ? Math.round(w * 10) / 10
          : Math.round(w * 0.453592 * 10) / 10;
      }
    }

    return {
      ...(height_cm != null && { height_cm }),
      ...(weight_kg != null && { weight_kg }),
    };
  }

  function onSkipBodyMetrics() {
    setHeightCmStr("");
    setHeightFeetStr("");
    setHeightInchesStr("");
    setWeightStr("");
  }

  function onContinue() {
    const body = parseHeightWeight();
    setGoals({
      healthPrimary,
      financePrimary,
      financeTargetAmount: financeAmount ? Number(financeAmount) : undefined,
      financeTargetDate: financeDate || undefined,
      productivityPrimary,
      newsTopics,
      ...(showHealth
        ? {
            height_cm: body.height_cm,
            weight_kg: body.weight_kg,
          }
        : body),
    });
    nextStep();
    router.push("/(onboarding)/notifications");
  }

  const inputStyle = useMemo(
    () => ({
      marginBottom: 8,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: colors.textPrimary,
      minWidth: 0,
    }),
    [colors],
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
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
          <Text
            style={{
              marginBottom: 8,
              fontSize: 12,
              fontWeight: "600",
              textTransform: "uppercase",
              letterSpacing: 0.5,
              color: colors.textSecondary,
            }}
          >
            Health
          </Text>
          <Text style={{ marginBottom: 12, fontSize: 14, color: colors.textPrimary }}>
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

          <View style={{ marginTop: 20 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
                Your height
              </Text>
              <View style={{ flexDirection: "row" }}>
                <TouchableOpacity
                  onPress={() => setHeightMetric(true)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    marginLeft: 6,
                    backgroundColor: heightMetric ? colors.accent : colors.surfaceSecondary,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: heightMetric ? colors.textInverse : colors.textSecondary,
                    }}
                  >
                    cm
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setHeightMetric(false)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    marginLeft: 6,
                    backgroundColor: !heightMetric ? colors.accent : colors.surfaceSecondary,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: !heightMetric ? colors.textInverse : colors.textSecondary,
                    }}
                  >
                    ft / in
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {heightMetric ? (
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <TextInput
                  style={[inputStyle, { flex: 1 }]}
                  placeholder="e.g. 175"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="decimal-pad"
                  value={heightCmStr}
                  onChangeText={setHeightCmStr}
                />
                <Text style={{ marginLeft: 8, color: colors.textSecondary }}>cm</Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <TextInput
                  style={[inputStyle, { flex: 1, marginRight: 8 }]}
                  placeholder="ft"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="number-pad"
                  value={heightFeetStr}
                  onChangeText={setHeightFeetStr}
                />
                <TextInput
                  style={[inputStyle, { flex: 1 }]}
                  placeholder="in"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="decimal-pad"
                  value={heightInchesStr}
                  onChangeText={setHeightInchesStr}
                />
              </View>
            )}

            <Text
              style={{
                marginTop: 16,
                marginBottom: 8,
                fontSize: 14,
                fontWeight: "600",
                color: colors.textPrimary,
              }}
            >
              Your current weight (optional)
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "flex-end",
                marginBottom: 8,
              }}
            >
              <TouchableOpacity
                onPress={() => setWeightMetric(true)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  marginRight: 6,
                  backgroundColor: weightMetric ? colors.accent : colors.surfaceSecondary,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: weightMetric ? colors.textInverse : colors.textSecondary,
                  }}
                >
                  kg
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setWeightMetric(false)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: !weightMetric ? colors.accent : colors.surfaceSecondary,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: !weightMetric ? colors.textInverse : colors.textSecondary,
                  }}
                >
                  lbs
                </Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={inputStyle}
              placeholder={weightMetric ? "e.g. 72" : "e.g. 160"}
              placeholderTextColor={colors.textTertiary}
              keyboardType="decimal-pad"
              value={weightStr}
              onChangeText={setWeightStr}
            />

            <TouchableOpacity onPress={onSkipBodyMetrics} style={{ marginTop: 8 }}>
              <Text style={{ fontSize: 13, color: colors.accent, fontWeight: "600" }}>
                Skip height &amp; weight
              </Text>
            </TouchableOpacity>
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
                style={{
                  marginBottom: 12,
                  borderRadius: 8,
                  backgroundColor: colors.surfaceSecondary,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  fontSize: 16,
                  color: colors.textPrimary,
                }}
                placeholder="e.g. 5000"
                placeholderTextColor={colors.textTertiary}
                keyboardType="numeric"
                value={financeAmount}
                onChangeText={setFinanceAmount}
              />
              <Text className="mb-1 text-xs font-medium text-slate-300">
                Deadline (YYYY-MM-DD)
              </Text>
              <TextInput
                style={{
                  borderRadius: 8,
                  backgroundColor: colors.surfaceSecondary,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  fontSize: 16,
                  color: colors.textPrimary,
                }}
                placeholder="e.g. 2026-12-31"
                placeholderTextColor={colors.textTertiary}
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
          style={{
            alignItems: "center",
            borderRadius: 9999,
            backgroundColor: colors.accent,
            paddingVertical: 12,
          }}
          onPress={onContinue}
        >
          <Text style={{ fontWeight: "600", color: colors.textInverse }}>
            Continue
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

