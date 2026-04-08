import { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  ScrollView,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { useSmartQuery } from "@/api/query-client";
import apiClient from "@/api/client";
import SkeletonBox from "@/components/SkeletonBox";
import GreetingCard from "@/components/home/GreetingCard";
import SuggestionCard from "@/components/home/SuggestionCard";
import DomainCardsRow from "@/components/home/DomainCardsRow";
import TodayAutomationsCard from "@/components/home/TodayAutomationsCard";
import LifeScoreSheet from "@/components/LifeScoreSheet";
import { useTheme } from "@/theme/ThemeContext";
import { useAuthStore } from "@/store/auth.store";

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
  automations?: Array<{
    id: string;
    name: string;
    type: string;
    schedule: string | null;
    /** DB `action` column (digest key); also exposed as action_type for UI */
    action: string | Record<string, unknown> | null;
    is_active: boolean;
    last_run_at: string | null;
    last_run_status: "success" | "failed" | "skipped" | null;
    action_type?: string;
    schedule_human?: string | null;
  }>;
  notification_log?: {
    id: string;
    title: string;
    body?: string | null;
    delivered_at: string;
  }[];
};

const FEED_ITEMS = ["greeting", "suggestion", "domains", "automations"] as const;

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuthStore();
  const [showScoreSheet, setShowScoreSheet] = useState(false);

  useEffect(() => {
    if (user?.active_domains?.includes("health")) {
      void import("@/health/health.service").then(({ requestHealthPermissions }) => {
        void requestHealthPermissions();
      });
    }
  }, [user?.active_domains]);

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

  const handleBrowseTemplates = useCallback(() => {
    router.push("/(app)/discover");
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
        style={{ flex: 1, backgroundColor: colors.background }}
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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={colors.accent}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {FEED_ITEMS.map((item) => {
          if (item === "greeting") {
            return (
              <View key={item}>
                <GreetingCard
                  greeting={dashboard.greeting}
                  date={dateLabel}
                  lifeScore={dashboard.life_score}
                  breakdown={breakdown}
                  onScorePress={handleScorePress}
                />
              </View>
            );
          }
          if (item === "suggestion") {
            return (
              <View key={item}>
                <SuggestionCard
                  suggestion={dashboard.ai_suggestion}
                  onPress={() =>
                    handleSuggestionPress(dashboard.ai_suggestion)
                  }
                />
              </View>
            );
          }
          if (item === "domains") {
            return (
              <View key={item}>
                <DomainCardsRow
                  domains={dashboard.domains}
                  onDomainPress={handleDomainPress}
                />
              </View>
            );
          }
          if (item === "automations") {
            const automationsForCard = (dashboard.automations ?? []).map(
              (a) => ({
                id: a.id,
                name: a.name,
                schedule_human: a.schedule_human ?? null,
                action_type:
                  a.action_type ??
                  (typeof a.action === "string" ? a.action : ""),
                schedule: a.schedule ?? null,
                last_run_status:
                  a.last_run_status === "success" ||
                  a.last_run_status === "failed"
                    ? a.last_run_status
                    : null,
              }),
            );
            return (
              <View key={item}>
                <TodayAutomationsCard
                  automations={automationsForCard}
                  onCreatePress={handleCreateAutomation}
                  notificationLog={dashboard.notification_log ?? []}
                  onBrowseTemplates={handleBrowseTemplates}
                />
              </View>
            );
          }
          return null;
        })}
      </ScrollView>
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
