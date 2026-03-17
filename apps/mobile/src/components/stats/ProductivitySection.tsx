import React, { memo, useMemo } from "react";
import { View, Text, Dimensions } from "react-native";
import {
  VictoryChart,
  VictoryBar,
  VictoryAxis,
  VictoryLine,
} from "victory-native";
import type { UserDailyStats, ScreenTimeDaily, Goal } from "shared-types";
import ScreenTimeChart from "./ScreenTimeChart";
import HeatmapGrid from "@/components/HeatmapGrid";

type Props = {
  dailyStats: UserDailyStats[];
  screenTimeData: ScreenTimeDaily[];
  platform: "android" | "ios";
  goals: Goal[];
};

function ProductivitySectionInner({
  dailyStats,
  screenTimeData,
  platform,
  goals,
}: Props) {
  const width = Dimensions.get("window").width - 32;

  const deepData = useMemo(
    () =>
      (dailyStats ?? []).map((d) => ({
        x: d.stat_date,
        y: (d.stats?.deep_work_minutes ?? 0) / 60,
      })),
    [dailyStats],
  );

  const goalMinutes = useMemo(() => {
    const g = goals.find((gg) => gg.domain === "productivity");
    return Number(g?.target_value ?? 120);
  }, [goals]);

  const goalHours = goalMinutes / 60;

  return (
    <View className="mb-5 rounded-3xl bg-[#F9FAFB] px-4 py-3">
      <Text className="mb-2 text-base font-semibold text-[#0D1B2A]">
        Productivity
      </Text>
      <View className="mb-3">
        <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
          Deep work (hours)
        </Text>
        <VictoryChart
          width={width}
          height={200}
          padding={{ top: 10, bottom: 40, left: 50, right: 20 }}
        >
          <VictoryAxis
            tickFormat={() => ""}
            style={{
              axis: { stroke: "#D1D5DB" },
            }}
          />
          <VictoryAxis
            dependentAxis
            tickFormat={(v) => `${v}h`}
            style={{
              axis: { stroke: "#D1D5DB" },
              grid: { stroke: "#E5E7EB", strokeDasharray: "4,4" },
              tickLabels: { fontSize: 9, fill: "#6B7280" },
            }}
          />
          <VictoryBar
            data={deepData}
            style={{ data: { fill: "#4b6cb7" } }}
          />
          <VictoryLine
            data={[
              { x: deepData[0]?.x ?? 0, y: goalHours },
              { x: deepData[deepData.length - 1]?.x ?? 1, y: goalHours },
            ]}
            style={{
              data: { stroke: "#10b981", strokeDasharray: "4,4" },
            }}
          />
        </VictoryChart>
      </View>
      <ScreenTimeChart screenTimeData={screenTimeData} platform={platform} />
      <HeatmapGrid dailyStats={dailyStats} label="Sessions recorded" />
    </View>
  );
}

const ProductivitySection = memo(ProductivitySectionInner);

export default ProductivitySection;

