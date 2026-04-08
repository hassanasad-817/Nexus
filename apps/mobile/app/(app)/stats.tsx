import {
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  Animated,
  TouchableOpacity,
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
import { useTheme } from "@/theme/ThemeContext";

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
  children: ReactNode;
  onLayoutSection: (domain: string, y: number) => void;
}) => {
  const { colors } = useTheme();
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
      <Text
        style={{
          marginTop: 16,
          marginBottom: 4,
          fontSize: 12,
          fontWeight: "600",
          textTransform: "uppercase",
          letterSpacing: 0.5,
          color: colors.textSecondary,
        }}
      >
        {title}
      </Text>
      <Animated.View>
        <View>
          <Animated.View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={toggle}
              style={{
                marginBottom: 8,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: 16,
                backgroundColor: colors.surface,
                paddingHorizontal: 12,
                paddingVertical: 8,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 2,
                elevation: 1,
              }}
            >
              <View className="flex-row items-center">
                <Ionicons name={icon as any} size={22} color={colors.textPrimary} />
                <Text
                  style={{
                    marginLeft: 8,
                    fontSize: 14,
                    fontWeight: "600",
                    color: colors.textPrimary,
                  }}
                >
                  {title}
                </Text>
              </View>
              <Animated.View style={chevronStyle}>
                <Ionicons name="chevron-down" size={20} color={colors.textTertiary} />
              </Animated.View>
            </TouchableOpacity>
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
  const { colors } = useTheme();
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
        style={{ flex: 1, backgroundColor: colors.background }}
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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        ref={scrollRef}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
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
                style={{
                  marginRight: 8,
                  borderRadius: 9999,
                  borderWidth: 1,
                  borderColor: colors.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  fontSize: 12,
                  overflow: "hidden",
                  backgroundColor: active ? colors.primary : "transparent",
                  color: active ? colors.textInverse : colors.primary,
                }}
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

