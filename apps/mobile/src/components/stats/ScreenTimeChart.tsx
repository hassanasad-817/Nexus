import { memo, useMemo } from "react";
import { View, Text, Platform, StyleSheet } from "react-native";
import { CartesianChart, Bar, StackedBar } from "victory-native";
import type { ScreenTimeDaily } from "@/types";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  screenTimeData: ScreenTimeDaily[];
  platform: "android" | "ios";
};

function ScreenTimeChartInner({ screenTimeData }: Props) {
  const { colors } = useTheme();
  const width = 320;
  const isAndroid = Platform.OS === "android";

  const hasSocial = screenTimeData.some(
    (d) => Number((d as ScreenTimeDaily).social_minutes ?? 0) > 0,
  );

  const stackedData = useMemo(() => {
    return screenTimeData.map((d: any) => ({
      x: d.stat_date,
      social: (d.social_minutes ?? 0) / 60,
      entertainment: (d.entertainment_minutes ?? 0) / 60,
      productivity: (d.productivity_minutes ?? 0) / 60,
    }));
  }, [screenTimeData]);

  const totalData = useMemo(() => {
    return screenTimeData.map((d: ScreenTimeDaily & { total_minutes?: number }) => ({
      x: d.stat_date,
      total:
        Number(d.total_minutes ?? d.total_screen_minutes ?? 0) / 60,
    }));
  }, [screenTimeData]);

  const labelStyle = useMemo(
    () => [styles.label, { color: colors.textPrimary }],
    [colors.textPrimary],
  );

  if (isAndroid && hasSocial && stackedData.length) {
    return (
      <View className="mt-3">
        <Text style={labelStyle}>Screen time by category (hours)</Text>
        <View style={{ width, height: 220 }}>
          <CartesianChart
            data={stackedData}
            xKey="x"
            yKeys={["social", "entertainment", "productivity"]}
            padding={{ top: 10, bottom: 28, left: 8, right: 8 }}
          >
            {({ points, chartBounds }) => (
              <StackedBar
                points={[
                  points.social,
                  points.entertainment,
                  points.productivity,
                ]}
                chartBounds={chartBounds}
                colors={[colors.error, colors.warning, colors.success]}
              />
            )}
          </CartesianChart>
        </View>
        <View className="mt-1">
          <Text style={{ fontSize: 11, color: colors.textSecondary }}>
            Enable Usage Access in Settings to see per-app breakdown.
          </Text>
        </View>
      </View>
    );
  }

  const noteText =
    Platform.OS === "android"
      ? "Enable Usage Access in Settings to see per-app breakdown."
      : "Per-app breakdown is only available on Android.";

  if (!totalData.length) {
    return (
      <View className="mt-3">
        <Text style={labelStyle}>Total screen time (hours)</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          No screen time data yet.
        </Text>
        <Text style={{ marginTop: 4, fontSize: 11, color: colors.textSecondary }}>
          {noteText}
        </Text>
      </View>
    );
  }

  return (
    <View className="mt-3">
      <Text style={labelStyle}>Total screen time (hours)</Text>
      <View style={{ width: 320, height: 220 }}>
        <CartesianChart
          data={totalData}
          xKey="x"
          yKeys={["total"]}
          padding={{ top: 10, bottom: 28, left: 8, right: 8 }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.total}
              chartBounds={chartBounds}
              color={colors.primaryLight}
            />
          )}
        </CartesianChart>
      </View>
      <Text style={{ marginTop: 4, fontSize: 11, color: colors.textSecondary }}>
        {noteText}
      </Text>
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

const ScreenTimeChart = memo(ScreenTimeChartInner);

export default ScreenTimeChart;
