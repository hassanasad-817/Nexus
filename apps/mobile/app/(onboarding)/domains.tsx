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
        className={`h-40 rounded-2xl border px-4 py-3 justify-between ${
          selected
            ? "border-sky-400 bg-sky-900/40"
            : "border-slate-700 bg-[#1B263B]"
        }`}
      >
        <View className="flex-row items-start justify-between">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-[#0D1B2A]">
            <IconComp name={item.icon as any} size={20} color="#E0E1DD" />
          </View>
          <View
            className={`h-5 w-5 items-center justify-center rounded-full border ${
              selected
                ? "border-sky-400 bg-sky-400"
                : "border-slate-600 bg-transparent"
            }`}
          >
            {selected ? (
              <Ionicons name="checkmark" size={14} color="#0D1B2A" />
            ) : null}
          </View>
        </View>
        <View>
          <Text className="text-sm font-semibold text-slate-50">
            {item.title}
          </Text>
          <Text className="mt-1 text-xs leading-4 text-slate-300">
            {item.description}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function DomainsScreen() {
  const router = useRouter();
  const { selectedDomains, toggleDomain, nextStep, setGoals } =
    useOnboardingStore();

  function onContinue() {
    if (!selectedDomains.length) return;
    setGoals({}); // reset domain-specific goals when starting
    nextStep();
    router.push("/(onboarding)/goals");
  }

  return (
    <ScrollView className="flex-1 bg-[#0D1B2A]" contentContainerStyle={{ paddingBottom: 32 }}>
      <View className="px-6 pt-8">
        <Text className="text-xl font-semibold text-slate-50 mb-1">
          What would you like to improve?
        </Text>
        <Text className="text-sm text-slate-300 mb-6">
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
          className={`items-center rounded-full py-3 ${
            selectedDomains.length
              ? "bg-sky-500"
              : "bg-slate-600/60"
          }`}
        >
          <Text
            className={`font-semibold ${
              selectedDomains.length ? "text-slate-900" : "text-slate-400"
            }`}
          >
            Continue
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

