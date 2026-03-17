import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { useSmartQuery } from "@/api/query-client";
import apiClient from "@/api/client";
import { useAuthStore } from "@/store/auth.store";
import SkeletonBox from "@/components/SkeletonBox";
import GreetingCard from "@/components/home/GreetingCard";
import SuggestionCard from "@/components/home/SuggestionCard";
import DomainCardsRow from "@/components/home/DomainCardsRow";
import TodayAutomationsCard from "@/components/home/TodayAutomationsCard";
import LifeScoreSheet from "@/components/LifeScoreSheet";

type DashboardTodayResponse = {
  greeting: string;
  life_score: number;
  domains: {
    health?: {
      sleep_minutes: number;
      steps: number;
      score: number;
      history?: number[];
    };
    finance?: {
      spending_today: number;
      spending_pct_of_budget?: number;
      score: number;
      history?: number[];
    };
    productivity?: {
      deep_work_minutes: number;
      screen_time_minutes: number;
      score: number;
      history?: number[];
    };
    news?: {
      unread_count: number;
      score?: number;
      history?: number[];
    };
  };
  ai_suggestion: string;
  pending_automations_today: number;
  automations?: {
    id: string;
    name: string;
    schedule_human: string | null;
    action_type: string;
  }[];
};

const FEED_ITEMS = ["greeting", "suggestion", "domains", "automations"] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [showScoreSheet, setShowScoreSheet] = useState(false);

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
  } = useSmartQuery<DashboardTodayResponse>({
    queryKey: ["dashboard", "today"],
    queryFn: async () => {
      const res = await apiClient.get<DashboardTodayResponse>("/dashboard/today");
      return res.data;
    },
  });

  const breakdown = useMemo(
    () => ({
      health: data?.domains.health?.score,
      finance: data?.domains.finance?.score,
      productivity: data?.domains.productivity?.score,
      news: data?.domains.news?.score,
    }),
    [data],
  );

  const handleDomainPress = useCallback(
    (domain: string) => {
      router.push(`/(app)/stats?domain=${encodeURIComponent(domain)}`);
    },
    [router],
  );

  const handleSuggestionPress = useCallback(
    (suggestion: string) => {
      router.push(
        `/(app)/chat?message=${encodeURIComponent(suggestion)}`,
      );
    },
    [router],
  );

  const handleCreateAutomation = useCallback(() => {
    router.push("/(app)/chat");
  }, [router]);

  const handleScorePress = useCallback(() => {
    setShowScoreSheet(true);
  }, []);

  const handleCloseSheet = useCallback(() => {
    setShowScoreSheet(false);
  }, []);

  const dateLabel = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }, []);

  if (isLoading && !data) {
    return (
      <ScrollView
        className="flex-1 bg-[#0D1B2A]"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      >
        <SkeletonBox width="100%" height={120} />
        <View style={{ marginTop: 12 }}>
          <SkeletonBox width="100%" height={80} />
        </View>
        <View style={{ marginTop: 12 }}>
          <SkeletonBox width="100%" height={220} />
        </View>
        <View style={{ marginTop: 12 }}>
          <SkeletonBox width="100%" height={140} />
        </View>
      </ScrollView>
    );
  }

  const dashboard = data!;

  return (
    <View className="flex-1 bg-[#0D1B2A]">
      <FlashList
        data={FEED_ITEMS}
        keyExtractor={(item) => item}
        estimatedItemSize={200}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor="#FFFFFF"
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        renderItem={({ item }) => {
          if (item === "greeting") {
            return (
              <GreetingCard
                greeting={dashboard.greeting}
                date={dateLabel}
                lifeScore={dashboard.life_score}
                breakdown={breakdown}
                onScorePress={handleScorePress}
              />
            );
          }
          if (item === "suggestion") {
            return (
              <SuggestionCard
                suggestion={dashboard.ai_suggestion}
                onPress={() =>
                  handleSuggestionPress(dashboard.ai_suggestion)
                }
              />
            );
          }
          if (item === "domains") {
            return (
              <DomainCardsRow
                domains={dashboard.domains}
                onDomainPress={handleDomainPress}
              />
            );
          }
          if (item === "automations") {
            return (
              <TodayAutomationsCard
                automations={dashboard.automations ?? []}
                onCreatePress={handleCreateAutomation}
              />
            );
          }
          return null;
        }}
      />
      {showScoreSheet && (
        <LifeScoreSheet
          score={dashboard.life_score}
          breakdown={breakdown}
          onClose={handleCloseSheet}
        />
      )}
    </View>
  );
}

