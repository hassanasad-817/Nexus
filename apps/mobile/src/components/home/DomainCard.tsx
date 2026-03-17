import React, { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SparkLine from "@/components/SparkLine";

type DomainKey = "health" | "finance" | "productivity" | "news";

type Props = {
  domain: DomainKey;
  primaryStat: string;
  primaryLabel: string;
  sparkData: number[];
  trend: "Better" | "Steady" | "Declining";
  onPress: () => void;
};

const DOMAIN_BG: Record<DomainKey, string> = {
  health: "#D4EDDA",
  finance: "#FFF3CD",
  productivity: "#D6E4F7",
  news: "#F3E5F5",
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
  const bg = DOMAIN_BG[domain];
  const icon = DOMAIN_ICON[domain];

  let trendBg = "#E9ECEF";
  let trendText = "#444444";
  if (trend === "Better") {
    trendBg = "#D4EDDA";
    trendText = "#1A4731";
  } else if (trend === "Steady") {
    trendBg = "#FFF3CD";
    trendText = "#7B5200";
  } else if (trend === "Declining") {
    trendBg = "#FDECEA";
    trendText = "#7B1D1D";
  }

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        width: 160,
        height: 200,
        marginRight: 12,
        borderRadius: 24,
        backgroundColor: bg,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <View className="flex-row items-center justify-between">
        <Ionicons name={icon as any} size={24} color="#0D1B2A" />
      </View>
      <View className="mt-2">
        <Text className="text-[13px] font-semibold text-[#1F2933] capitalize">
          {domain}
        </Text>
        <Text className="mt-1 text-[24px] font-bold text-[#0D1B2A]">
          {primaryStat}
        </Text>
        <Text className="mt-1 text-[12px] text-[#4B5563]">
          {primaryLabel}
        </Text>
      </View>
      <View className="mt-auto">
        <SparkLine
          data={sparkData}
          color="#1B4F8A"
          width={130}
          height={40}
        />
        <View
          className="mt-1 self-start rounded-full px-2 py-0.5"
          style={{ backgroundColor: trendBg }}
        >
          <Text
            className="text-[11px] font-semibold"
            style={{ color: trendText }}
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

