import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useState, useMemo, useCallback } from "react";
import {
  AUTOMATION_TEMPLATES,
  type AutomationTemplate,
} from "@/data/automation-templates";
import TemplateSetupSheet from "@/components/discover/TemplateSetupSheet";
import { useTheme } from "@/theme/ThemeContext";
import type { ThemeColors } from "@/theme/colors";

const CATEGORY_KEYS = [
  "all",
  "health",
  "productivity",
  "finance",
  "smart_triggers",
  "daily_life",
] as const;

type ActiveCategory = (typeof CATEGORY_KEYS)[number];

function categoryConfig(colors: ThemeColors) {
  const cfg: Record<
    ActiveCategory,
    { label: string; color: string }
  > = {
    all: { label: "All", color: colors.primary },
    health: { label: "Health", color: colors.health },
    productivity: { label: "Productivity", color: colors.warning },
    finance: { label: "Finance", color: colors.finance },
    smart_triggers: { label: "Smart Triggers", color: colors.news },
    daily_life: { label: "Daily Life", color: colors.error },
  };
  return cfg;
}

function lightTint(hex: string): string {
  if (hex.startsWith("#") && hex.length === 7) {
    return `${hex}22`;
  }
  return `${hex}22`;
}

type TemplateCardProps = {
  template: AutomationTemplate;
  onSetup: (t: AutomationTemplate) => void;
  colors: ThemeColors;
  styles: ReturnType<typeof buildStyles>;
};

function TemplateCard({ template, onSetup, colors, styles }: TemplateCardProps) {
  return (
    <View style={styles.card}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: lightTint(template.color) },
        ]}
      >
        <Ionicons
          name={template.icon as keyof typeof Ionicons.glyphMap}
          size={24}
          color={template.color}
        />
      </View>
      <View style={styles.cardMiddle}>
        <Text style={styles.cardName} numberOfLines={1}>
          {template.name}
        </Text>
        <Text style={styles.cardDesc} numberOfLines={2}>
          {template.description}
        </Text>
      </View>
      <View style={styles.cardRight}>
        {template.popular ? (
          <Text style={[styles.popularBadge, { color: colors.warning }]}>
            ★ Popular
          </Text>
        ) : null}
        <TouchableOpacity
          onPress={() => onSetup(template)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.setupLink, { color: colors.accent }]}>
            Set up
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function buildStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    listContent: {
      paddingBottom: 24,
    },
    headerBlock: {
      paddingHorizontal: 20,
      paddingTop: 8,
      marginBottom: 16,
    },
    screenTitle: {
      fontSize: 28,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    screenSubtitle: {
      fontSize: 15,
      color: colors.textSecondary,
      marginTop: 6,
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: 20,
      marginBottom: 16,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 12,
      height: 44,
      paddingHorizontal: 12,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 16,
      color: colors.textPrimary,
      paddingVertical: 0,
    },
    pillsScroll: {
      paddingHorizontal: 20,
      gap: 8,
      paddingBottom: 16,
      flexDirection: "row",
      alignItems: "center",
    },
    pill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      marginRight: 8,
    },
    pillText: {
      fontSize: 14,
      fontWeight: "600",
    },
    popularBlock: {
      marginBottom: 8,
    },
    popularTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.textPrimary,
      paddingHorizontal: 20,
      marginBottom: 12,
    },
    popularListContent: {
      paddingHorizontal: 20,
      gap: 12,
      paddingBottom: 8,
      flexDirection: "row",
      alignItems: "stretch",
    },
    popularCard: {
      width: 200,
      height: 130,
      borderRadius: 16,
      padding: 12,
      justifyContent: "space-between",
    },
    popularName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
      flex: 1,
      marginTop: 8,
    },
    popularCtaText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.accent,
    },
    sectionHeader: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
      paddingHorizontal: 20,
      marginBottom: 8,
      marginTop: 4,
    },
    card: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      marginHorizontal: 8,
      marginVertical: 6,
      padding: 12,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 3,
      elevation: 2,
    },
    iconWrap: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    cardMiddle: {
      flex: 1,
      marginLeft: 12,
      marginRight: 8,
    },
    cardName: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    cardDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 4,
    },
    cardRight: {
      alignItems: "flex-end",
      justifyContent: "center",
      minWidth: 72,
    },
    popularBadge: {
      fontSize: 11,
      fontWeight: "600",
      marginBottom: 4,
    },
    setupLink: {
      fontSize: 13,
      fontWeight: "700",
    },
  });
}

export default function DiscoverScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => buildStyles(colors), [colors]);
  const catCfg = useMemo(() => categoryConfig(colors), [colors]);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<ActiveCategory>("all");
  const [selectedTemplate, setSelectedTemplate] =
    useState<AutomationTemplate | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AUTOMATION_TEMPLATES.filter((t) => {
      const catOk =
        activeCategory === "all" || t.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  const popularTemplates = useMemo(
    () => AUTOMATION_TEMPLATES.filter((t) => t.popular),
    [],
  );

  const showPopular =
    activeCategory === "all" && searchQuery.trim() === "";

  const sectionLabel = catCfg[activeCategory].label;
  const sectionCount = filteredTemplates.length;

  const handleSetup = useCallback((t: AutomationTemplate) => {
    setSelectedTemplate(t);
    setSheetOpen(true);
  }, []);

  const handleSheetClose = useCallback(() => {
    setSheetOpen(false);
    setSelectedTemplate(null);
  }, []);

  const ListHeader = useCallback(
    () => (
      <>
        <View style={styles.headerBlock}>
          <Text style={styles.screenTitle}>Discover</Text>
          <Text style={styles.screenSubtitle}>Set up your AI automations</Text>
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search automations..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsScroll}
        >
          {CATEGORY_KEYS.map((key) => {
            const active = activeCategory === key;
            const cfg = catCfg[key];
            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.pill,
                  active
                    ? { backgroundColor: cfg.color }
                    : { backgroundColor: colors.surfaceSecondary },
                ]}
                onPress={() => setActiveCategory(key)}
              >
                <Text
                  style={[
                    styles.pillText,
                    active
                      ? { color: colors.textInverse }
                      : { color: colors.textSecondary },
                  ]}
                >
                  {cfg.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {showPopular ? (
          <View style={styles.popularBlock}>
            <Text style={styles.popularTitle}>Popular</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              contentContainerStyle={styles.popularListContent}
            >
              {popularTemplates.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.popularCard,
                    { backgroundColor: lightTint(item.color) },
                  ]}
                  activeOpacity={0.9}
                  onPress={() => handleSetup(item)}
                >
                  <Ionicons
                    name={item.icon as keyof typeof Ionicons.glyphMap}
                    size={28}
                    color={item.color}
                  />
                  <Text style={styles.popularName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.popularCtaText}>Set up →</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <Text style={styles.sectionHeader}>
          {sectionLabel} ({sectionCount})
        </Text>
      </>
    ),
    [
      searchQuery,
      activeCategory,
      showPopular,
      popularTemplates,
      sectionLabel,
      sectionCount,
      handleSetup,
      styles,
      colors,
      catCfg,
    ],
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.listContent}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        <ListHeader />
        {filteredTemplates.map((t) => (
          <TemplateCard
            key={t.id}
            template={t}
            onSetup={handleSetup}
            colors={colors}
            styles={styles}
          />
        ))}
      </ScrollView>
      {sheetOpen && selectedTemplate ? (
        <TemplateSetupSheet
          template={selectedTemplate}
          onClose={handleSheetClose}
        />
      ) : null}
    </SafeAreaView>
  );
}
