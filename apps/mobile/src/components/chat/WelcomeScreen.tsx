import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeContext";
import type { ThemeColors } from "@/theme/colors";

interface QuickActionChip {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  message: string;
}

interface WelcomeScreenProps {
  onQuickAction: (message: string) => void;
  quickActions: QuickActionChip[];
}

function buildStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: "flex-start",
      paddingTop: 40,
    },
    content: {
      alignItems: "center",
      paddingHorizontal: 24,
      paddingVertical: 32,
    },
    icon: {
      fontSize: 64,
      marginBottom: 24,
    },
    title: {
      fontSize: 28,
      fontWeight: "700",
      color: colors.textPrimary,
      marginBottom: 8,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 15,
      color: colors.textSecondary,
      marginBottom: 40,
      textAlign: "center",
      lineHeight: 22,
    },
    chipsGrid: {
      width: "100%",
      rowGap: 12,
      columnGap: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
    },
    chip: {
      width: "48%",
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 12,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
      minHeight: 100,
      justifyContent: "center",
    },
    chipIcon: {
      marginBottom: 8,
    },
    chipLabel: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.textPrimary,
      textAlign: "center",
      lineHeight: 18,
    },
  });
}

export default function WelcomeScreen({
  onQuickAction,
  quickActions,
}: WelcomeScreenProps) {
  const { colors } = useTheme();
  const styles = buildStyles(colors);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ alignItems: "center", paddingBottom: 32 }}
    >
      <View style={styles.content}>
        <Ionicons
          name="hardware-chip-outline"
          size={64}
          color={colors.accent}
          style={styles.icon}
        />
        <Text style={styles.title}>What can I help with?</Text>
        <Text style={styles.subtitle}>
          I can track your health, manage finances, boost productivity, and more.{"\n"}
          Try a quick action or ask anything.
        </Text>

        <View style={styles.chipsGrid}>
          {quickActions.map((action, idx) => (
            <Pressable
              key={idx}
              style={({ pressed }) => [
                styles.chip,
                {
                  opacity: pressed ? 0.7 : 1,
                  borderColor: action.color,
                  backgroundColor: `${action.color}10`,
                },
              ]}
              onPress={() => onQuickAction(action.message)}
            >
              <Ionicons
                name={action.icon}
                size={28}
                color={action.color}
                style={styles.chipIcon}
              />
              <Text style={styles.chipLabel}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
