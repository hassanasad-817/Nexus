import { useMemo, useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useTheme } from "@/theme/ThemeContext";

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

export default function LifeScoreSheet({ score, breakdown, onClose }: Props) {
  const { colors } = useTheme();
  const snapPoints = useMemo(() => ["50%"], []);
  const sheetRef = useRef<BottomSheet | null>(null);

  const domains: { key: keyof Breakdown; label: string; color: string }[] =
    useMemo(
      () => [
        { key: "health", label: "Health", color: colors.health },
        { key: "finance", label: "Finance", color: colors.finance },
        {
          key: "productivity",
          label: "Productivity",
          color: colors.productivity,
        },
        { key: "news", label: "News", color: colors.news },
      ],
      [colors],
    );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          paddingHorizontal: 16,
          paddingTop: 12,
        },
        title: {
          fontSize: 18,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        subtitle: {
          marginTop: 4,
          fontSize: 13,
          color: colors.textSecondary,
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
          color: colors.textPrimary,
        },
        rowValue: {
          fontSize: 13,
          fontWeight: "500",
          color: colors.textPrimary,
        },
        barBackground: {
          height: 10,
          borderRadius: 5,
          backgroundColor: colors.surfaceTertiary,
          overflow: "hidden",
        },
        barFill: {
          height: 10,
          borderRadius: 5,
        },
      }),
    [colors],
  );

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
        <Text style={styles.subtitle}>Overall score today: {score}/100</Text>
        {domains.map((d) => {
          const value = breakdown[d.key];
          if (value == null) return null;
          return (
            <BarRow
              key={d.key}
              label={d.label}
              color={d.color}
              value={value}
              styles={styles}
            />
          );
        })}
      </BottomSheetView>
    </BottomSheet>
  );
}

type BarRowProps = {
  label: string;
  color: string;
  value: number;
  styles: {
    row: object;
    rowHeader: object;
    rowLabel: object;
    rowValue: object;
    barBackground: object;
    barFill: object;
  };
};

function BarRow({ label, color, value, styles }: BarRowProps) {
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
