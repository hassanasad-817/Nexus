import React, { memo, useMemo } from "react";
import { View, Text } from "react-native";
import type { UserWeeklyStats, Goal } from "shared-types";
import SpendingDonut from "./SpendingDonut";
import SavingsProgress from "./SavingsProgress";

type Category = {
  category: string;
  total: number;
  currency: string;
};

type Props = {
  categories: Category[];
  weeklyStats: UserWeeklyStats | null;
  goals: Goal[];
};

function FinanceSectionInner({ categories, goals }: Props) {
  const financeGoal = useMemo(
    () =>
      goals.find(
        (g) => g.domain === "finance" && g.target_value !== null,
      ) ?? null,
    [goals],
  );

  const currency = categories[0]?.currency ?? undefined;

  return (
    <View className="mb-5 rounded-3xl bg-[#F9FAFB] px-4 py-3">
      <Text className="mb-2 text-base font-semibold text-[#0D1B2A]">
        Finance
      </Text>
      <SpendingDonut categories={categories} />
      {financeGoal && financeGoal.target_value !== null && (
        <SavingsProgress
          current={financeGoal.current_value}
          target={financeGoal.target_value!}
          deadline={financeGoal.deadline}
          currency={currency}
        />
      )}
    </View>
  );
}

const FinanceSection = memo(FinanceSectionInner);

export default FinanceSection;

