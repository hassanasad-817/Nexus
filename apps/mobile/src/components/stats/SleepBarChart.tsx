import { memo, useMemo } from "react";
import { View, Text, Dimensions, StyleSheet } from "react-native";
import { CartesianChart, Bar, Line } from "victory-native";
import type { UserDailyStats, UserWeeklyStats } from "@/types";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  dailyStats: UserDailyStats[];
  weeklyStats: UserWeeklyStats | null;
};

function SleepBarChartInner({ dailyStats, weeklyStats: _weeklyStats }: Props) {
  const { colors } = useTheme();
  const width = Dimensions.get("window").width - 32;
  const days = dailyStats ?? [];

  const { chartData, thisWeekAvg, lastWeekAvg, deltaPct } = useMemo(() => {
    if (!days.length) {
      return {
        chartData: [] as { x: string; sleep: number; rolling: number }[],
        thisWeekAvg: 0,
        lastWeekAvg: 0,
        deltaPct: 0,
      };
    }

    const bar = days.map((d) => ({
      x: d.stat_date,
      y: Number(d.stats?.sleep_minutes ?? 0) / 60,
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
      prevAvg > 0
        ? ((thisAvg - prevAvg) / prevAvg) * 100
        : thisAvg > 0
          ? 100
          : 0;

    const chartData = bar.map((d, i) => ({
      x: d.x,
      sleep: d.y,
      rolling: roll[i]?.y ?? d.y,
    }));

    return {
      chartData,
      thisWeekAvg: thisAvg,
      lastWeekAvg: prevAvg,
      deltaPct: delta,
    };
  }, [days]);

  const deltaColor = deltaPct >= 0 ? colors.success : colors.error;

  const labelStyle = useMemo(
    () => [styles.label, { color: colors.textPrimary }],
    [colors.textPrimary],
  );

  if (!chartData.length) {
    return (
      <View className="mb-4">
        <Text style={labelStyle}>Sleep duration (hours)</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          No sleep data yet.
        </Text>
      </View>
    );
  }

  return (
    <View className="mb-4">
      <Text style={labelStyle}>Sleep duration (hours)</Text>
      <View style={{ width, height: 220 }}>
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={["sleep", "rolling"]}
          padding={{ top: 10, bottom: 28, left: 8, right: 8 }}
        >
          {({ points, chartBounds }) => (
            <>
              <Bar
                points={points.sleep}
                chartBounds={chartBounds}
                color={colors.textSecondary}
              />
              <Line
                points={points.rolling}
                color={colors.primary}
                strokeWidth={2}
              />
            </>
          )}
        </CartesianChart>
      </View>
      <View className="mt-1 flex-row justify-between">
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Avg this week: {thisWeekAvg.toFixed(1)}h
        </Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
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

const styles = StyleSheet.create({
  label: {
    marginBottom: 4,
    fontSize: 14,
    fontWeight: "600",
  },
});

const SleepBarChart = memo(SleepBarChartInner);

export default SleepBarChart;
