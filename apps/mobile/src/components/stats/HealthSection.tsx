import { memo, useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { UserDailyStats, UserWeeklyStats } from "@/types";
import SleepBarChart from "./SleepBarChart";
import ActivityRings from "./ActivityRings";
import CorrelationCard from "./CorrelationCard";
import { useTheme } from "@/theme/ThemeContext";
import apiClient from "@/api/client";

type Props = {
  dailyStats: UserDailyStats[];
  weeklyStats: UserWeeklyStats | null;
  correlation: number | null;
};

type ProfileRow = {
  height_cm?: number | null;
  weight_kg?: number | null;
};

function BmiCard({
  heightCm,
  weightKg,
}: {
  heightCm: number;
  weightKg: number;
}) {
  const { colors } = useTheme();
  const bmi = weightKg / Math.pow(heightCm / 100, 2);
  const bmiCategory =
    bmi < 18.5
      ? "Underweight"
      : bmi < 25
        ? "Normal weight"
        : bmi < 30
          ? "Overweight"
          : "Obese";

  const categoryColor =
    bmi < 18.5 || bmi >= 30
      ? colors.error
      : bmi < 25
        ? colors.success
        : colors.warning;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginBottom: 16,
          borderRadius: 16,
          backgroundColor: colors.surface,
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderWidth: 1,
          borderColor: colors.border,
        },
        value: {
          fontSize: 32,
          fontWeight: "700",
          color: colors.textPrimary,
        },
        label: {
          marginTop: 4,
          fontSize: 15,
          fontWeight: "600",
        },
        note: {
          marginTop: 8,
          fontSize: 12,
          color: colors.textSecondary,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.card}>
      <Text style={styles.value}>{bmi.toFixed(1)}</Text>
      <Text style={[styles.label, { color: categoryColor }]}>{bmiCategory}</Text>
      <Text style={styles.note}>Based on your height and weight</Text>
    </View>
  );
}

function HealthSectionInner({ dailyStats, weeklyStats, correlation }: Props) {
  const { colors } = useTheme();
  const today = dailyStats[dailyStats.length - 1];
  const stats = today?.stats ?? {};
  const steps = Number(stats.step_count ?? 0);
  const activeMinutes = Number(stats.workout_minutes ?? 0);
  const workoutCount = Number(stats.workout_sessions ?? 0);

  const stepGoal = 8000;

  const { data: profile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: async () => {
      const res = await apiClient.get<{ profile: ProfileRow }>("/user/profile");
      return res.data.profile;
    },
  });

  const heightCm = profile?.height_cm;
  const weightKg = profile?.weight_kg;
  const showBmi =
    heightCm != null &&
    weightKg != null &&
    Number(heightCm) > 0 &&
    Number(weightKg) > 0;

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
        title: {
          marginBottom: 8,
          fontSize: 16,
          fontWeight: "600",
          color: colors.textPrimary,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Health</Text>
      {showBmi ? (
        <BmiCard heightCm={Number(heightCm)} weightKg={Number(weightKg)} />
      ) : null}
      <SleepBarChart dailyStats={dailyStats} weeklyStats={weeklyStats} />
      <ActivityRings
        steps={steps}
        stepGoal={stepGoal}
        activeMinutes={activeMinutes}
        workoutCount={workoutCount}
      />
      <CorrelationCard correlation={correlation} />
    </View>
  );
}

const HealthSection = memo(HealthSectionInner);

export default HealthSection;
