import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSyncStatus } from "@/hooks/useSyncStatus";

const TAB_CONFIG = [
  { name: "index", title: "Home", icon: "home-outline", activeIcon: "home" },
  {
    name: "chat",
    title: "Chat",
    icon: "chatbubble-outline",
    activeIcon: "chatbubble",
  },
  {
    name: "stats",
    title: "Stats",
    icon: "bar-chart-outline",
    activeIcon: "bar-chart",
  },
  {
    name: "automations",
    title: "Automations",
    icon: "flash-outline",
    activeIcon: "flash",
  },
  {
    name: "profile",
    title: "Profile",
    icon: "person-circle-outline",
    activeIcon: "person-circle",
  },
] as const;

export default function AppTabsLayout() {
  const syncStatus = useSyncStatus();
  const pending = syncStatus.pending;

  return (
    <Tabs
      screenOptions={({ route }) => {
        const tab = TAB_CONFIG.find((t) => t.name === route.name)!;
        return {
          headerShown: false,
          tabBarStyle: {
            backgroundColor: "#0D1B2A",
            borderTopColor: "#1B4F8A",
            borderTopWidth: 1,
            height: 60,
            paddingBottom: 8,
            paddingTop: 4,
          },
          tabBarActiveTintColor: "#4a9eed",
          tabBarInactiveTintColor: "#6B7E9A",
          tabBarLabelStyle: { fontSize: 11, fontWeight: "500" },
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={
                (focused ? tab.activeIcon : tab.icon) as keyof typeof Ionicons.glyphMap
              }
              size={22}
              color={color}
            />
          ),
          tabBarBadge:
            tab.name === "automations" && pending > 0 ? "" : undefined,
          tabBarBadgeStyle:
            tab.name === "automations"
              ? {
                  backgroundColor: "#f59e0b",
                  minWidth: 8,
                  height: 8,
                  borderRadius: 4,
                  top: 4,
                  right: 4,
                }
              : undefined,
          title: tab.title,
        };
      }}
    />
  );
}

