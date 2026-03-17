import React, { memo } from "react";
import { View, Text } from "react-native";
import type { UserDailyStats, UserWeeklyStats } from "shared-types";
import SleepBarChart from "./SleepBarChart";
import ActivityRings from "./ActivityRings";
import CorrelationCard from "./CorrelationCard";

type Props = {
  dailyStats: UserDailyStats[];
  weeklyStats: UserWeeklyStats | null;
  correlation: number | null;
};

function HealthSectionInner({ dailyStats, weeklyStats, correlation }: Props) {
  const today = dailyStats[dailyStats.length - 1];
  const stats = today?.stats ?? {};
  const steps = Number(stats.step_count ?? 0);
  const sleepMinutes = Number(stats.sleep_minutes ?? 0);
  const activeMinutes = Number(stats.workout_minutes ?? 0);
  const workoutCount = Number(stats.workout_sessions ?? 0);

  const stepGoal = 8000;

  return (
    <View className="mb-5 rounded-3xl bg-[#F9FAFB] px-4 py-3">
      <Text className="mb-2 text-base font-semibold text-[#0D1B2A]">
        Health
      </Text>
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

