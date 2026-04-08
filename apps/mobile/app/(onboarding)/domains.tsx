import { useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeInUp,
} from "react-native-reanimated";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useOnboardingStore } from "@/store/onboarding.store";
import type { Domain } from "@/store/onboarding.store";
import { useRouter } from "expo-router";
import { useTheme } from "@/theme/ThemeContext";

const CARDS: {
  key: Domain;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap | keyof typeof Feather.glyphMap;
  iconSet: "ion" | "feather";
}[] = [
  {
    key: "health",
    title: "Health & Fitness",
    description: "Track sleep, workouts, steps and activity",
    icon: "heart",
    iconSet: "ion",
  },
  {
    key: "finance",
    title: "Finance",
    description: "Analyse spending, reach savings goals",
    icon: "bar-chart-2",
    iconSet: "feather",
  },
  {
    key: "productivity",
    title: "Productivity & Goals",
    description: "Build habits, track deep work and tasks",
    icon: "target",
    iconSet: "feather",
  },
  {
    key: "news",
    title: "News & Briefings",
    description: "Daily digest of your chosen topics",
    icon: "newspaper-outline",
    iconSet: "ion",
  },
];

function DomainCard({
  item,
  selected,
  onToggle,
  index,
}: {
  item: (typeof CARDS)[number];
  selected: boolean;
  onToggle: () => void;
  index: number;
}) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.value = withTiming(selected ? 0.97 : 1, { duration: 120 });
  }, [selected]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const IconComp = item.iconSet === "ion" ? Ionicons : Feather;

  return (
    <Animated.View
      entering={FadeInUp.delay(index * 60).springify()}
      style={style}
      className="w-1/2 p-2"
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onToggle}
        style={{
          height: 160,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: selected ? colors.accent : colors.border,
          paddingHorizontal: 16,
          paddingVertical: 12,
          justifyContent: "space-between",
          backgroundColor: selected ? colors.accentLight : colors.surfaceSecondary,
        }}
      >
        <View className="flex-row items-start justify-between">
          <View
            style={{
              height: 36,
              width: 36,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 9999,
              backgroundColor: colors.primary,
            }}
          >
            <IconComp name={item.icon as any} size={20} color={colors.textInverse} />
          </View>
          <View
            style={{
              height: 20,
              width: 20,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 9999,
              borderWidth: 1,
              borderColor: selected ? colors.accent : colors.border,
              backgroundColor: selected ? colors.accent : "transparent",
            }}
          >
            {selected ? (
              <Ionicons name="checkmark" size={14} color={colors.textInverse} />
            ) : null}
          </View>
        </View>
        <View>
          <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
            {item.title}
          </Text>
          <Text style={{ marginTop: 4, fontSize: 12, lineHeight: 16, color: colors.textSecondary }}>
            {item.description}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function DomainsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  // Multi-select: `selectedDomains` is string[] in the onboarding store (toggle per card).
  const { selectedDomains, toggleDomain, nextStep, setGoals } =
    useOnboardingStore();

  function onContinue() {
    if (!selectedDomains.length) return;
    setGoals({}); // reset domain-specific goals when starting
    nextStep();
    router.push("/(onboarding)/goals");
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View className="px-6 pt-8">
        <Text style={{ fontSize: 20, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 }}>
          What would you like to improve?
        </Text>
        <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 24 }}>
          Select all that apply. You can change this later.
        </Text>
      </View>

      <View className="px-2 flex-row flex-wrap">
        {CARDS.map((card, idx) => (
          <DomainCard
            key={card.key}
            item={card}
            index={idx}
            selected={selectedDomains.includes(card.key)}
            onToggle={() => toggleDomain(card.key)}
          />
        ))}
      </View>

      <View className="mt-6 px-6">
        <TouchableOpacity
          disabled={!selectedDomains.length}
          onPress={onContinue}
          style={{
            alignItems: "center",
            borderRadius: 9999,
            paddingVertical: 12,
            backgroundColor: selectedDomains.length ? colors.accent : colors.surfaceTertiary,
          }}
        >
          <Text
            style={{
              fontWeight: "600",
              color: selectedDomains.length ? colors.textInverse : colors.textTertiary,
            }}
          >
            Continue
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

