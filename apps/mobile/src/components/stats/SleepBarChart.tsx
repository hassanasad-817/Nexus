import React, { memo, useMemo } from "react";
import { View, Text, Dimensions } from "react-native";
import {
  VictoryChart,
  VictoryBar,
  VictoryLine,
  VictoryAxis,
} from "victory-native";
import type { UserDailyStats, UserWeeklyStats } from "shared-types";

type Props = {
  dailyStats: UserDailyStats[];
  weeklyStats: UserWeeklyStats | null;
};

function SleepBarChartInner({ dailyStats, weeklyStats }: Props) {
  const width = Dimensions.get("window").width - 32;
  const days = dailyStats ?? [];

  const { barData, rollingAvg, thisWeekAvg, lastWeekAvg, deltaPct } =
    useMemo(() => {
      if (!days.length) {
        return {
          barData: [],
          rollingAvg: [],
          thisWeekAvg: 0,
          lastWeekAvg: 0,
          deltaPct: 0,
        };
      }

      const bar = days.map((d) => ({
        x: d.stat_date,
        y: (d.stats?.sleep_minutes ?? 0) / 60,
      }));

      const roll: { x: string; y: number }[] = [];
      for (let i = 0; i < bar.length; i += 1) {
        const start = Math.max(0, i - 6);
        const slice = bar.slice(start, i + 1);
        const avg =
          slice.reduce((s, p) => s + p.y, 0) / Math.max(slice.length, 1);
        roll.push({ x: bar[i].x, y: avg });
      }

      const last7 = bar.slice(-7);
      const prev7 = bar.slice(-14, -7);
      const thisAvg =
        last7.reduce((s, p) => s + p.y, 0) / Math.max(last7.length, 1);
      const prevAvg =
        prev7.reduce((s, p) => s + p.y, 0) / Math.max(prev7.length, 1);
      const delta =
        prevAvg > 0 ? ((thisAvg - prevAvg) / prevAvg) * 100 : thisAvg > 0 ? 100 : 0;

      return {
        barData: bar,
        rollingAvg: roll,
        thisWeekAvg: thisAvg,
        lastWeekAvg: prevAvg,
        deltaPct: delta,
      };
    }, [days]);

  const tickValues = useMemo(
    () => barData.map((d) => d.x),
    [barData],
  );

  const tickFormat = (dateStr: string) => {
    try {
      const d = new Date(`${dateStr}T00:00:00`);
      const dow = d.getDay(); // 0=Sun
      if (dow === 1 || dow === 3 || dow === 5) {
        return d.toLocaleDateString(undefined, {
          weekday: "short",
        });
      }
    } catch {
      // ignore
    }
    return "";
  };

  const deltaColor = deltaPct >= 0 ? "#16a34a" : "#dc2626";

  return (
    <View className="mb-4">
      <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
        Sleep duration (hours)
      </Text>
      <VictoryChart
        width={width}
        height={220}
        padding={{ top: 10, bottom: 40, left: 50, right: 20 }}
      >
        <VictoryAxis
          tickValues={tickValues}
          tickFormat={tickFormat}
          style={{
            axis: { stroke: "transparent" },
            ticks: { stroke: "transparent" },
            tickLabels: { fontSize: 9, fill: "#6B7280" },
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
          data={barData}
          style={{
            data: {
              fill: ({ datum }) => {
                if (datum.y < 6) return "#ef4444";
                if (datum.y < 7) return "#f59e0b";
                return "#22c55e";
              },
            },
          }}
          barRatio={0.8}
        />
        <VictoryLine
          data={rollingAvg}
          style={{
            data: { stroke: "#0D1B2A", strokeWidth: 2 },
          }}
        />
      </VictoryChart>
      <View className="mt-1 flex-row justify-between">
        <Text className="text-xs text-slate-600">
          Avg this week: {thisWeekAvg.toFixed(1)}h
        </Text>
        <Text className="text-xs text-slate-600">
          Last week: {lastWeekAvg.toFixed(1)}h{" "}
          <Text style={{ color: deltaColor }}>
            ({deltaPct >= 0 ? "↑" : "↓"}
            {Math.abs(deltaPct).toFixed(0)}%)
          </Text>
        </Text>
      </View>
    </View>
  );
}

const SleepBarChart = memo(SleepBarChartInner);

export default SleepBarChart;

