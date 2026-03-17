import React, { useMemo, useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";

type Breakdown = {
  health?: number;
  finance?: number;
  productivity?: number;
  news?: number;
};

type Props = {
  score: number;
  breakdown: Breakdown;
  onClose: () => void;
};

const domains: { key: keyof Breakdown; label: string; color: string }[] = [
  { key: "health", label: "Health", color: "#22c55e" },
  { key: "finance", label: "Finance", color: "#f59e0b" },
  { key: "productivity", label: "Productivity", color: "#4b6cb7" },
  { key: "news", label: "News", color: "#8b5cf6" },
];

export default function LifeScoreSheet({ score, breakdown, onClose }: Props) {
  const snapPoints = useMemo(() => ["50%"], []);
  const sheetRef = useRef<BottomSheet | null>(null);

  useEffect(() => {
    return () => {
      onClose();
    };
  }, [onClose]);

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={onClose}
      index={0}
    >
      <BottomSheetView style={styles.container}>
        <Text style={styles.title}>Life score breakdown</Text>
        <Text style={styles.subtitle}>
          Overall score today: {score}/100
        </Text>
        {domains.map((d) => {
          const value = breakdown[d.key];
          if (value == null) return null;
          return <BarRow key={d.key} label={d.label} color={d.color} value={value} />;
        })}
      </BottomSheetView>
    </BottomSheet>
  );
}

type BarRowProps = {
  label: string;
  color: string;
  value: number;
};

function BarRow({ label, color, value }: BarRowProps) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(100, value)) / 100,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [anim, value]);

  const width = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{Math.round(value)}/100</Text>
      </View>
      <View style={styles.barBackground}>
        <Animated.View
          style={[
            styles.barFill,
            {
              backgroundColor: color,
              width,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#0D1B2A",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  row: {
    marginTop: 16,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  rowLabel: {
    fontSize: 13,
    color: "#111827",
  },
  rowValue: {
    fontSize: 13,
    fontWeight: "500",
    color: "#111827",
  },
  barBackground: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E5E7EB",
    overflow: "hidden",
  },
  barFill: {
    height: 10,
    borderRadius: 5,
  },
});

