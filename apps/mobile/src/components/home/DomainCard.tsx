import { memo, useMemo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SparkLine from "@/components/SparkLine";
import { useTheme } from "@/theme/ThemeContext";

type DomainKey = "health" | "finance" | "productivity" | "news";

type Props = {
  domain: DomainKey;
  primaryStat: string;
  primaryLabel: string;
  sparkData: number[];
  trend: "Better" | "Steady" | "Declining";
  onPress: () => void;
};

const DOMAIN_ICON: Record<DomainKey, string> = {
  health: "heart-outline",
  finance: "wallet-outline",
  productivity: "checkmark-circle-outline",
  news: "newspaper-outline",
};

function DomainCardInner({
  domain,
  primaryStat,
  primaryLabel,
  sparkData,
  trend,
  onPress,
}: Props) {
  const { colors } = useTheme();

  const domainBg = useMemo(() => {
    const map: Record<DomainKey, string> = {
      health: colors.healthLight,
      finance: colors.warningLight,
      productivity: colors.productivityLight,
      news: colors.newsLight,
    };
    return map[domain];
  }, [colors, domain]);

  const icon = DOMAIN_ICON[domain];

  const trendStyle = useMemo(() => {
    if (trend === "Better") {
      return { bg: colors.successLight, text: colors.success };
    }
    if (trend === "Steady") {
      return { bg: colors.warningLight, text: colors.warning };
    }
    if (trend === "Declining") {
      return { bg: colors.errorLight, text: colors.error };
    }
    return { bg: colors.surfaceTertiary, text: colors.textSecondary };
  }, [colors, trend]);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        width: 160,
        height: 200,
        marginRight: 12,
        borderRadius: 24,
        backgroundColor: domainBg,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <View className="flex-row items-center justify-between">
        <Ionicons name={icon as any} size={24} color={colors.textPrimary} />
      </View>
      <View className="mt-2">
        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: colors.textPrimary,
            textTransform: "capitalize",
          }}
        >
          {domain}
        </Text>
        <Text
          style={{
            marginTop: 4,
            fontSize: 24,
            fontWeight: "700",
            color: colors.textPrimary,
          }}
        >
          {primaryStat}
        </Text>
        <Text
          style={{
            marginTop: 4,
            fontSize: 12,
            color: colors.textSecondary,
          }}
        >
          {primaryLabel}
        </Text>
      </View>
      <View className="mt-auto">
        <SparkLine
          data={sparkData}
          color={colors.primaryLight}
          width={130}
          height={40}
        />
        <View
          className="mt-1 self-start rounded-full px-2 py-0.5"
          style={{ backgroundColor: trendStyle.bg }}
        >
          <Text
            className="text-[11px] font-semibold"
            style={{ color: trendStyle.text }}
          >
            {trend}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const DomainCard = memo(
  DomainCardInner,
  (prev, next) =>
    prev.domain === next.domain &&
    prev.primaryStat === next.primaryStat &&
    prev.primaryLabel === next.primaryLabel &&
    prev.trend === next.trend &&
    prev.onPress === next.onPress &&
    prev.sparkData.length === next.sparkData.length,
);

export default DomainCard;
