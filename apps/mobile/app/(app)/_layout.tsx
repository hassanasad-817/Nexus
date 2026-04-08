import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo } from "react";
import { useSyncStatus } from "@/hooks/useSyncStatus";
import { useAuthStore } from "@/store/auth.store";
import { useTheme } from "@/theme/ThemeContext";

const TAB_CONFIG = [
  { name: "index", title: "Home", icon: "home-outline", activeIcon: "home" },
  {
    name: "chat",
    title: "Chat",
    icon: "chatbubble-outline",
    activeIcon: "chatbubble",
  },
  {
    name: "discover",
    title: "Discover",
    icon: "compass-outline",
    activeIcon: "compass",
  },
  {
    name: "stats",
    title: "Stats",
    icon: "bar-chart-outline",
    activeIcon: "bar-chart",
  },
  {
    name: "profile",
    title: "Profile",
    icon: "person-circle-outline",
    activeIcon: "person-circle",
  },
] as const;

export default function AppTabsLayout() {
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    if (user.active_domains?.includes("health")) {
      void Promise.all([
        import("@/health/health.service").then(({ requestHealthPermissions }) => {
          void requestHealthPermissions();
        }),
        import("@/health/health.sync").then(({ syncHealthData }) => {
          void syncHealthData();
        }),
      ]);
    }

    if (user.active_domains?.includes("productivity")) {
      void import("@/screentime/screen-time.sync").then(({ syncScreenTime }) => {
        void syncScreenTime();
      });
    }

    void import("@/location/location.service").then(({ startTracking }) => {
      void startTracking();
    });
  }, [user?.id, user?.active_domains]);

  const syncStatus = useSyncStatus();
  const pending = syncStatus.pending;
  const { colors } = useTheme();

  const screenOptions = useMemo(
    () =>
      ({ route }: { route: { name: string } }) => {
        const tab = TAB_CONFIG.find((t) => t.name === route.name);
        if (!tab) {
          return { headerShown: false };
        }
        return {
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.tabBarBorder,
            borderTopWidth: 1,
            height: 60,
            paddingBottom: 8,
            paddingTop: 4,
          },
          tabBarActiveTintColor: colors.tabBarActive,
          tabBarInactiveTintColor: colors.tabBarInactive,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "500" as const },
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => (
            <Ionicons
              name={
                (focused ? tab.activeIcon : tab.icon) as keyof typeof Ionicons.glyphMap
              }
              size={22}
              color={color}
            />
          ),
          tabBarBadge:
            tab.name === "profile" && pending > 0 ? "" : undefined,
          tabBarBadgeStyle:
            tab.name === "profile"
              ? {
                  backgroundColor: colors.warning,
                  minWidth: 8,
                  height: 8,
                  borderRadius: 4,
                  top: 4,
                  right: 4,
                }
              : undefined,
          title: tab.title,
        };
      },
    [colors, pending],
  );

  return (
    <Tabs screenOptions={screenOptions}>
      {/* Stack-style routes: registered but hidden from tab bar */}
      <Tabs.Screen name="automations" options={{ href: null }} />
      <Tabs.Screen name="places" options={{ href: null }} />
    </Tabs>
  );
}
