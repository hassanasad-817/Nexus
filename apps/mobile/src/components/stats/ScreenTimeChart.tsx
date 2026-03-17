import React, { memo } from "react";
import { View, Text, Platform } from "react-native";
import {
  VictoryChart,
  VictoryBar,
  VictoryAxis,
  VictoryStack,
  VictoryGroup,
} from "victory-native";
import type { ScreenTimeDaily } from "shared-types";

type Props = {
  screenTimeData: ScreenTimeDaily[];
  platform: "android" | "ios";
};

function ScreenTimeChartInner({ screenTimeData }: Props) {
  const width = 320;
  const isAndroid = Platform.OS === "android";

  const hasSocial = screenTimeData.some(
    (d: any) => Number(d.social_minutes ?? 0) > 0,
  );

  if (isAndroid && hasSocial) {
    const social = screenTimeData.map((d: any) => ({
      x: d.stat_date,
      y: (d.social_minutes ?? 0) / 60,
    }));
    const entertainment = screenTimeData.map((d: any) => ({
      x: d.stat_date,
      y: (d.entertainment_minutes ?? 0) / 60,
    }));
    const productivity = screenTimeData.map((d: any) => ({
      x: d.stat_date,
      y: (d.productivity_minutes ?? 0) / 60,
    }));

    return (
      <View className="mt-3">
        <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
          Screen time by category (hours)
        </Text>
        <VictoryChart
          width={width}
          height={220}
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
          <VictoryStack>
            <VictoryBar
              data={social}
              style={{ data: { fill: "#ef4444" } }}
            />
            <VictoryBar
              data={entertainment}
              style={{ data: { fill: "#f59e0b" } }}
            />
            <VictoryBar
              data={productivity}
              style={{ data: { fill: "#22c55e" } }}
            />
          </VictoryStack>
        </VictoryChart>
        <View className="mt-1">
          <Text className="text-[11px] text-slate-500">
            Enable Usage Access in Settings to see per-app breakdown.
          </Text>
        </View>
      </View>
    );
  }

  const total = screenTimeData.map((d: any) => ({
    x: d.stat_date,
    y: (d.total_minutes ?? 0) / 60,
  }));

  const noteText =
    Platform.OS === "android"
      ? "Enable Usage Access in Settings to see per-app breakdown."
      : "Per-app breakdown is only available on Android.";

  return (
    <View className="mt-3">
      <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
        Total screen time (hours)
      </Text>
      <VictoryChart
        width={320}
        height={220}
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
          data={total}
          style={{ data: { fill: "#4b6cb7" } }}
        />
      </VictoryChart>
      <Text className="mt-1 text-[11px] text-slate-500">
        {noteText}
      </Text>
    </View>
  );
}

const ScreenTimeChart = memo(ScreenTimeChartInner);

export default ScreenTimeChart;

