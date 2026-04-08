import { memo, useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import type { UserWeeklyStats, Goal } from "@/types";
import SpendingDonut from "./SpendingDonut";
import SavingsProgress from "./SavingsProgress";
import { useTheme } from "@/theme/ThemeContext";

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
  const { colors } = useTheme();
  const financeGoal = useMemo(
    () =>
      goals.find(
        (g) => g.domain === "finance" && g.target_value !== null,
      ) ?? null,
    [goals],
  );

  const currency = categories[0]?.currency ?? undefined;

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
      <Text style={styles.title}>Finance</Text>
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
