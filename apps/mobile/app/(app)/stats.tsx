import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { useSmartQuery } from "@/api/query-client";
import { apiClient } from "@/api/client";
import { useAuthStore } from "@/store/auth.store";
import SkeletonBox from "@/components/SkeletonBox";
import HealthSection from "@/components/stats/HealthSection";
import FinanceSection from "@/components/stats/FinanceSection";
import ProductivitySection from "@/components/stats/ProductivitySection";

type StatsResponse = {
  life_score: number;
  domain_scores: {
    health?: number;
    finance?: number;
    productivity?: number;
  };
  daily_stats: any[];
  weekly_stats: any | null;
  screen_time: any[];
  finance_categories: Array<{
    category: string;
    total: number;
    currency: string;
  }>;
  goals: any[];
};

const CollapsibleSection = ({
  title,
  domain,
  icon,
  children,
  onLayoutSection,
}: {
  title: string;
  domain: string;
  icon: string;
  children: React.ReactNode;
  onLayoutSection: (domain: string, y: number) => void;
}) => {
  const [open, setOpen] = useState(true);
  const [contentHeight, setContentHeight] = useState(0);
  const animHeight = useRef(new Animated.Value(1)).current;
  const chevronAnim = useRef(new Animated.Value(1)).current;

  const toggle = () => {
    const toValue = open ? 0 : 1;
    Animated.parallel([
      Animated.timing(animHeight, {
        toValue,
        duration: 280,
        useNativeDriver: false,
      }),
      Animated.timing(chevronAnim, {
        toValue,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start();
    setOpen(!open);
  };

  const heightStyle = {
    height: animHeight.interpolate({
      inputRange: [0, 1],
      outputRange: [0, contentHeight],
    }),
    overflow: "hidden" as const,
  };

  const chevronStyle = {
    transform: [
      {
        rotate: chevronAnim.interpolate({
          inputRange: [0, 1],
          outputRange: ["0deg", "180deg"],
        }),
      },
    ],
  };

  return (
    <View
      onLayout={(e) => {
        onLayoutSection(domain, e.nativeEvent.layout.y);
      }}
    >
      <Text className="mt-4 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </Text>
      <Animated.View>
        <View>
          <Animated.View>
            <View
              className="mb-2 flex-row items-center justify-between rounded-2xl bg-white px-3 py-2 shadow-sm"
            >
              <View className="flex-row items-center">
                <Ionicons name={icon as any} size={22} color="#0D1B2A" />
                <Text className="ml-2 text-sm font-semibold text-[#0D1B2A]">
                  {title}
                </Text>
              </View>
              <Animated.View style={chevronStyle}>
                <Ionicons name="chevron-down" size={20} color="#888" />
              </Animated.View>
            </View>
          </Animated.View>
        </View>
      </Animated.View>
      <Animated.View style={heightStyle}>
        <View
          onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}
        >
          <View className="mt-1">{children}</View>
        </View>
      </Animated.View>
    </View>
  );
};

export default function StatsScreen() {
  const { user } = useAuthStore();
  const scrollRef = useRef<ScrollView | null>(null);
  const sectionRefs = useRef<Record<string, number>>({});

  const {
    data,
    isLoading,
    refetch,
  } = useSmartQuery<StatsResponse>({
    queryKey: ["stats", "all"],
    queryFn: async () => {
      const res = await apiClient.get<StatsResponse>("/dashboard/life-score");
      return res.data;
    },
  });

  const activeDomains: string[] =
    (user as any)?.active_domains ?? ["health", "finance", "productivity"];

  const onLayoutSection = useCallback((domain: string, y: number) => {
    sectionRefs.current[domain] = y;
  }, []);

  const scrollToDomain = useCallback(
    (domain: string | null) => {
      if (!scrollRef.current) return;
      if (!domain) {
        scrollRef.current.scrollTo({ y: 0, animated: true });
        return;
      }
      const y = sectionRefs.current[domain] ?? 0;
      scrollRef.current.scrollTo({ y, animated: true });
    },
    [],
  );

  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);

  const onRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (isLoading || !data) {
    return (
      <ScrollView
        className="flex-1 bg-[#0D1B2A]"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        <SkeletonBox width="60%" height={20} />
        <View className="mt-4">
          <SkeletonBox width="100%" height={220} />
        </View>
        <View className="mt-4">
          <SkeletonBox width="100%" height={220} />
        </View>
        <View className="mt-4">
          <SkeletonBox width="100%" height={220} />
        </View>
      </ScrollView>
    );
  }

  const { daily_stats, weekly_stats, screen_time, finance_categories, goals } =
    data;

  const pills = ["All", ...activeDomains];

  return (
    <View className="flex-1 bg-[#0D1B2A]">
      <ScrollView
        ref={scrollRef}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        <View className="mb-3 flex-row">
          {pills.map((d) => {
            const isAll = d === "All";
            const key = isAll ? null : d;
            const active =
              (isAll && selectedDomain == null) || key === selectedDomain;
            return (
              <Text
                key={d}
                onPress={() => {
                  setSelectedDomain(key);
                  scrollToDomain(key);
                }}
                className={`mr-2 rounded-full border px-3 py-1 text-xs ${
                  active
                    ? "border-[#0D1B2A] bg-[#0D1B2A] text-white"
                    : "border-[#0D1B2A] text-[#0D1B2A]"
                }`}
              >
                {d}
              </Text>
            );
          })}
        </View>

        {activeDomains.includes("health") && (
          <CollapsibleSection
            title="Health"
            domain="health"
            icon="fitness-outline"
            onLayoutSection={onLayoutSection}
          >
            <HealthSection
              dailyStats={daily_stats}
              weeklyStats={weekly_stats}
              correlation={(weekly_stats as any)?.corr_sleep_screen ?? null}
            />
          </CollapsibleSection>
        )}

        {activeDomains.includes("finance") && (
          <CollapsibleSection
            title="Finance"
            domain="finance"
            icon="card-outline"
            onLayoutSection={onLayoutSection}
          >
            <FinanceSection
              categories={finance_categories}
              weeklyStats={weekly_stats}
              goals={goals}
            />
          </CollapsibleSection>
        )}

        {activeDomains.includes("productivity") && (
          <CollapsibleSection
            title="Productivity"
            domain="productivity"
            icon="briefcase-outline"
            onLayoutSection={onLayoutSection}
          >
            <ProductivitySection
              dailyStats={daily_stats}
              screenTimeData={screen_time}
              platform={Platform.OS === "android" ? "android" : "ios"}
              goals={goals}
            />
          </CollapsibleSection>
        )}
      </ScrollView>
    </View>
  );
}

