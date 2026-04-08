import { memo, useMemo } from "react";
import { View, Text, FlatList, StyleSheet } from "react-native";
import { PolarChart, Pie } from "victory-native";
import { formatCurrency, formatCurrencyCompact } from "@/utils/currency";
import { useTheme } from "@/theme/ThemeContext";

type Category = {
  category: string;
  total: number;
  currency: string;
};

type Props = {
  categories: Category[];
};

function SpendingDonutInner({ categories }: Props) {
  const { colors } = useTheme();
  const data = categories ?? [];
  const total = data.reduce((s, c) => s + c.total, 0);
  const currency = data[0]?.currency ?? null;

  const COLOR_MAP: Record<string, string> = useMemo(
    () => ({
      dining: colors.error,
      groceries: colors.success,
      transport: colors.accent,
      entertainment: colors.news,
      subscriptions: colors.warning,
      utilities: colors.info,
      health: colors.health,
      shopping: colors.finance,
      other: colors.textTertiary,
    }),
    [colors],
  );

  const pieData = useMemo(
    () =>
      data
        .filter((c) => c.total > 0)
        .map((c) => ({
          label: c.category || "other",
          value: c.total,
          color: COLOR_MAP[c.category] ?? COLOR_MAP.other,
        })),
    [data, COLOR_MAP],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginBottom: 16,
          borderRadius: 24,
          backgroundColor: colors.surface,
          paddingHorizontal: 16,
          paddingVertical: 12,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 2,
        },
        title: {
          marginBottom: 4,
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        centerTotal: {
          fontSize: 16,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        centerLabel: {
          fontSize: 12,
          color: colors.textSecondary,
        },
        legendMain: {
          fontSize: 11,
          fontWeight: "500",
          color: colors.textPrimary,
        },
        legendSub: {
          fontSize: 10,
          color: colors.textSecondary,
        },
        emptyBg: {
          width: 180,
          height: 180,
          borderRadius: 90,
          backgroundColor: colors.surfaceSecondary,
          justifyContent: "center",
          alignItems: "center",
        },
      }),
    [colors],
  );

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Spending by category</Text>
      <View className="flex-row">
        <View style={{ width: 180, height: 180 }}>
          {pieData.length > 0 ? (
            <PolarChart
              data={pieData}
              labelKey="label"
              valueKey="value"
              colorKey="color"
            >
              <Pie.Chart innerRadius={50} size={180} />
            </PolarChart>
          ) : (
            <View style={styles.emptyBg}>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                No spending
              </Text>
            </View>
          )}
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 180,
              height: 180,
              justifyContent: "center",
              alignItems: "center",
              pointerEvents: "none",
            }}
          >
            <Text style={styles.centerLabel}>This month</Text>
            <Text style={styles.centerTotal}>
              {formatCurrencyCompact(total, currency)}
            </Text>
          </View>
        </View>
        <View className="ml-3 flex-1">
          <FlatList
            data={data}
            keyExtractor={(item) => item.category || "other"}
            numColumns={2}
            renderItem={({ item }) => {
              const color = COLOR_MAP[item.category] ?? COLOR_MAP.other;
              return (
                <View className="mb-2 w-1/2 flex-row items-center">
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: color,
                      marginRight: 6,
                    }}
                  />
                  <View className="flex-1">
                    <Text style={styles.legendMain} numberOfLines={1}>
                      {item.category || "Other"}
                    </Text>
                    <Text style={styles.legendSub}>
                      {formatCurrency(item.total, item.currency)}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        </View>
      </View>
    </View>
  );
}

const SpendingDonut = memo(SpendingDonutInner);

export default SpendingDonut;
