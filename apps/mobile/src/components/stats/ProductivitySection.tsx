import { memo, useMemo } from "react";
import { View, Text, Dimensions, StyleSheet } from "react-native";
import { CartesianChart, Bar, Line } from "victory-native";
import type { UserDailyStats, ScreenTimeDaily, Goal } from "@/types";
import ScreenTimeChart from "./ScreenTimeChart";
import HeatmapGrid from "@/components/HeatmapGrid";
import { useTheme } from "@/theme/ThemeContext";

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
  const { colors } = useTheme();
  const width = Dimensions.get("window").width - 32;

  const deepData = useMemo(
    () =>
      (dailyStats ?? []).map((d) => ({
        x: d.stat_date,
        y: Number(d.stats?.deep_work_minutes ?? 0) / 60,
      })),
    [dailyStats],
  );

  const goalMinutes = useMemo(() => {
    const g = goals.find((gg) => gg.domain === "productivity");
    return Number(g?.target_value ?? 120);
  }, [goals]);

  const goalHours = goalMinutes / 60;

  const chartData = useMemo(
    () =>
      deepData.map((d) => ({
        x: d.x,
        deep: d.y,
        goal: goalHours,
      })),
    [deepData, goalHours],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        section: {
          marginBottom: 20,
          borderRadius: 24,
          backgroundColor: colors.surfaceSecondary,
          paddingHorizontal: 16,
          paddingVertical: 12,
        },
        sectionTitle: {
          marginBottom: 8,
          fontSize: 16,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        chartTitle: {
          marginBottom: 4,
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        empty: {
          fontSize: 12,
          color: colors.textSecondary,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Productivity</Text>
      <View className="mb-3">
        <Text style={styles.chartTitle}>Deep work (hours)</Text>
        {!chartData.length ? (
          <Text style={styles.empty}>No deep work data yet.</Text>
        ) : (
          <View style={{ width, height: 200 }}>
            <CartesianChart
              data={chartData}
              xKey="x"
              yKeys={["deep", "goal"]}
              padding={{ top: 10, bottom: 28, left: 8, right: 8 }}
            >
              {({ points, chartBounds }) => (
                <>
                  <Bar
                    points={points.deep}
                    chartBounds={chartBounds}
                    color={colors.primaryLight}
                  />
                  <Line
                    points={points.goal}
                    color={colors.success}
                    strokeWidth={2}
                  />
                </>
              )}
            </CartesianChart>
          </View>
        )}
      </View>
      <ScreenTimeChart screenTimeData={screenTimeData} platform={platform} />
      <HeatmapGrid dailyStats={dailyStats} label="Sessions recorded" />
    </View>
  );
}

const ProductivitySection = memo(ProductivitySectionInner);

export default ProductivitySection;
