import { memo, useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import LifeScoreRing from "@/components/LifeScoreRing";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  greeting: string;
  date: string;
  lifeScore: number;
  breakdown: {
    health?: number;
    finance?: number;
    productivity?: number;
    news?: number;
  };
  onScorePress: () => void;
};

function GreetingCardInner({
  greeting,
  date,
  lifeScore,
  breakdown: _breakdown,
  onScorePress,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginBottom: 12,
          borderRadius: 24,
          backgroundColor: colors.surface,
          paddingHorizontal: 20,
          paddingVertical: 16,
          shadowColor: "#000",
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 2,
        },
        greeting: {
          fontSize: 24,
          fontWeight: "700",
          color: colors.textPrimary,
        },
        date: {
          marginTop: 4,
          fontSize: 14,
          color: colors.textSecondary,
        },
        subtitle: {
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        hint: {
          marginTop: 4,
          fontSize: 12,
          color: colors.textSecondary,
        },
      }),
    [colors],
  );

  return (
    <View style={styles.card}>
      <View className="mb-4">
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.date}>{date}</Text>
      </View>
      <View className="flex-row items-center">
        <TouchableOpacity activeOpacity={0.8} onPress={onScorePress}>
          <LifeScoreRing score={lifeScore} size={96} />
        </TouchableOpacity>
        <View className="ml-4 flex-1">
          <Text style={styles.subtitle}>Your overall score today</Text>
          <Text style={styles.hint}>
            Tap the ring to see how health, finance, productivity and news each
            contribute.
          </Text>
        </View>
      </View>
    </View>
  );
}

const GreetingCard = memo(
  GreetingCardInner,
  (prev, next) =>
    prev.lifeScore === next.lifeScore && prev.greeting === next.greeting,
);

export default GreetingCard;
