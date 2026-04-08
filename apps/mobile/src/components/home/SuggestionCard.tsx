import { memo, useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  suggestion: string;
  onPress: () => void;
};

function SuggestionCardInner({ suggestion, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          marginBottom: 12,
          borderRadius: 24,
          backgroundColor: colors.accentLight,
          paddingHorizontal: 16,
          paddingVertical: 12,
        },
        label: {
          marginLeft: 4,
          fontSize: 11,
          fontWeight: "600",
          textTransform: "uppercase",
          letterSpacing: 1,
          color: colors.primaryLight,
        },
        body: {
          marginTop: 8,
          fontSize: 18,
          color: colors.textPrimary,
        },
      }),
    [colors],
  );

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.card}>
      <View className="flex-row items-center">
        <Ionicons name="sparkles-outline" size={16} color={colors.primaryLight} />
        <Text style={styles.label}>AI Suggestion</Text>
      </View>
      <Text style={styles.body}>{suggestion}</Text>
    </TouchableOpacity>
  );
}

const SuggestionCard = memo(
  SuggestionCardInner,
  (prev, next) => prev.suggestion === next.suggestion,
);

export default SuggestionCard;
