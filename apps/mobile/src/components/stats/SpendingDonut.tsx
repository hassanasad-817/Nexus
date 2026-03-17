import React, { memo, useMemo } from "react";
import { View, Text, FlatList } from "react-native";
import {
  VictoryPie,
} from "victory-native";
import { formatCurrency, formatCurrencyCompact } from "@/utils/currency";

type Category = {
  category: string;
  total: number;
  currency: string;
};

type Props = {
  categories: Category[];
};

const COLOR_MAP: Record<string, string> = {
  dining: "#ef4444",
  groceries: "#22c55e",
  transport: "#4a9eed",
  entertainment: "#8b5cf6",
  subscriptions: "#f59e0b",
  utilities: "#06b6d4",
  health: "#ec4899",
  shopping: "#84cc16",
  other: "#888888",
};

function SpendingDonutInner({ categories }: Props) {
  const data = categories ?? [];
  const total = data.reduce((s, c) => s + c.total, 0);
  const currency = data[0]?.currency ?? null;

  const pieData = useMemo(
    () =>
      data.map((c) => ({
        x: c.category || "other",
        y: c.total,
        fill: COLOR_MAP[c.category] ?? COLOR_MAP.other,
      })),
    [data],
  );

  return (
    <View className="mb-4 rounded-3xl bg-white px-4 py-3 shadow-sm">
      <Text className="mb-1 text-sm font-semibold text-[#0D1B2A]">
        Spending by category
      </Text>
      <View className="flex-row">
        <View style={{ width: 180, height: 180 }}>
          <VictoryPie
            data={pieData}
            width={180}
            height={180}
            colorScale={pieData.map((p) => p.fill)}
            innerRadius={50}
            padAngle={2}
            labels={() => ""}
          />
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 180,
              height: 180,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text className="text-xs text-slate-500">This month</Text>
            <Text className="text-base font-semibold text-[#0D1B2A]">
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
                    <Text
                      className="text-[11px] font-medium text-[#111827]"
                      numberOfLines={1}
                    >
                      {item.category || "Other"}
                    </Text>
                    <Text className="text-[10px] text-slate-500">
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

