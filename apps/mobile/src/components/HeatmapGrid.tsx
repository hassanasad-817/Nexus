import React, { memo, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  Pressable,
} from "react-native";
import type { UserDailyStats } from "shared-types";

type Props = {
  dailyStats: UserDailyStats[];
  label?: string;
};

type Cell = {
  dateStr: string;
  value: number;
};

type TooltipState = {
  visible: boolean;
  dateStr: string;
  value: number;
};

function buildCells(stats: UserDailyStats[]): { cells: Cell[]; dates: Date[] } {
  const map = new Map<string, number>();
  stats.forEach((s) => {
    const dateStr = (s as any).stat_date ?? (s as any).date;
    const count = Number((s as any).stats?.sessions_recorded ?? 0);
    map.set(dateStr, count);
  });

  const cells: Cell[] = [];
  const dates: Date[] = [];
  const today = new Date();
  for (let i = 89; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    cells.push({
      dateStr: iso,
      value: map.get(iso) ?? 0,
    });
    dates.push(d);
  }
  return { cells, dates };
}

function HeatmapGridInner({ dailyStats, label }: Props) {
  const { cells, dates } = useMemo(
    () => buildCells(dailyStats ?? []),
    [dailyStats],
  );
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    dateStr: "",
    value: 0,
  });

  const renderCell = ({ item }: { item: Cell }) => {
    let bg = "#E9ECEF";
    if (item.value === 1) bg = "#74C0FC";
    else if (item.value === 2 || item.value === 3) bg = "#4A9EED";
    else if (item.value >= 4) bg = "#1864AB";

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onLongPress={() =>
          setTooltip({
            visible: true,
            dateStr: item.dateStr,
            value: item.value,
          })
        }
        style={{
          width: 12,
          height: 12,
          borderRadius: 2,
          margin: 1,
          backgroundColor: bg,
        }}
      />
    );
  };

  const weekdayLabels = ["M", "T", "W", "T", "F", "S", "S"];

  const columnHeaders = useMemo(() => {
    if (!dates.length) return Array(13).fill("");
    return Array.from({ length: 13 }, (_v, weekIndex) => {
      const firstDayOfWeek = dates[weekIndex * 7];
      const prevWeekFirstDay =
        weekIndex > 0 ? dates[(weekIndex - 1) * 7] : null;
      const showLabel =
        !prevWeekFirstDay ||
        firstDayOfWeek.getMonth() !== prevWeekFirstDay.getMonth();
      return showLabel
        ? firstDayOfWeek.toLocaleString("default", { month: "short" })
        : "";
    });
  }, [dates]);

  return (
    <View className="mt-3">
      {label && (
        <Text className="mb-1 text-xs font-semibold text-[#0D1B2A]">
          {label}
        </Text>
      )}
      <View className="flex-row">
        <View className="mr-1 justify-between py-1">
          {weekdayLabels.map((d) => (
            <Text
              key={d}
              className="text-[9px] text-slate-400"
            >
              {d}
            </Text>
          ))}
        </View>
        <View>
          <View
            style={{
              flexDirection: "row",
              paddingLeft: 20,
              marginBottom: 2,
            }}
          >
            {columnHeaders.map((label, i) => (
              <Text
                key={i}
                style={{
                  width: 14,
                  fontSize: 9,
                  color: "#888888",
                }}
              >
                {label}
              </Text>
            ))}
          </View>
          <FlatList
            data={cells}
            keyExtractor={(item, index) => item.dateStr + index}
            numColumns={13}
            scrollEnabled={false}
            renderItem={renderCell}
          />
        </View>
      </View>
      <Modal
        transparent
        visible={tooltip.visible}
        animationType="fade"
        onRequestClose={() =>
          setTooltip((t) => ({
            ...t,
            visible: false,
          }))
        }
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.3)",
            justifyContent: "center",
            alignItems: "center",
          }}
          onPress={() =>
            setTooltip((t) => ({
              ...t,
              visible: false,
            }))
          }
        >
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 8,
              backgroundColor: "#0D1B2A",
            }}
          >
            <Text className="text-xs font-semibold text-slate-50">
              {tooltip.dateStr}
            </Text>
            <Text className="mt-1 text-[11px] text-slate-200">
              {tooltip.value} sessions
            </Text>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const HeatmapGrid = memo(
  HeatmapGridInner,
  (prev, next) => prev.dailyStats.length === next.dailyStats.length,
);

export default HeatmapGrid;

