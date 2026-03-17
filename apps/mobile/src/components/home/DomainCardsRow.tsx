import React, { memo } from "react";
import { View, FlatList } from "react-native";
import type { UserDailyStats } from "@nexus/shared-types";
import DomainCard from "./DomainCard";

type DomainsShape = {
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

type Props = {
  domains: DomainsShape;
  onDomainPress: (domain: keyof DomainsShape) => void;
};

const DomainCardsRow = memo(function DomainCardsRow({
  domains,
  onDomainPress,
}: Props) {
  const items: { key: keyof DomainsShape; data: any }[] = [];
  (["health", "finance", "productivity", "news"] as const).forEach((k) => {
    const d = domains[k];
    if (!d) return;
    items.push({ key: k, data: d });
  });

  return (
    <View className="mb-3">
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.key)}
        horizontal
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => {
          const { key, data } = item;
          let primaryStat = "";
          let primaryLabel = "";
          let spark: number[] = data.history ?? [];
          let trend: "Better" | "Steady" | "Declining" = "Steady";

          if (key === "health") {
            primaryStat = `${(data.sleep_minutes / 60).toFixed(1)}h sleep`;
            primaryLabel = `${data.steps} steps`;
          } else if (key === "finance") {
            const pct = data.spending_pct_of_budget ?? 0;
            primaryStat = `${pct.toFixed(0)}% of budget`;
            primaryLabel = `$${data.spending_today.toFixed(2)} spent today`;
          } else if (key === "productivity") {
            primaryStat = `${(data.deep_work_minutes / 60).toFixed(1)}h focus`;
            primaryLabel = `${Math.round(
              data.screen_time_minutes / 60,
            )}h screen`;
          } else if (key === "news") {
            primaryStat = `${data.unread_count} stories`;
            primaryLabel = "Unread today";
          }

          if (spark.length >= 2) {
            const half = Math.floor(spark.length / 2);
            const first =
              spark.slice(0, half).reduce((s, v) => s + v, 0) /
              Math.max(half, 1);
            const last =
              spark.slice(half).reduce((s, v) => s + v, 0) /
              Math.max(spark.length - half, 1);
            const delta = last - first;
            if (delta > 0.1) trend = "Better";
            else if (delta < -0.1) trend = "Declining";
            else trend = "Steady";
          }

          return (
            <DomainCard
              domain={key as any}
              primaryStat={primaryStat}
              primaryLabel={primaryLabel}
              sparkData={spark}
              trend={trend}
              onPress={() => onDomainPress(key)}
            />
          );
        }}
      />
    </View>
  );
});

export default DomainCardsRow;

