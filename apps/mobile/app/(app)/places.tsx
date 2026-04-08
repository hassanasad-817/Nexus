import { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import * as Location from "expo-location";
import { getMMKVStorage } from "@/utils/mmkv";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import ngeohash from "ngeohash";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeContext";
import type { ThemeColors } from "@/theme/colors";

const storage = getMMKVStorage({ id: "places" });
const PLACES_DICT_KEY = "places:dict";

type PlaceType = "home" | "work" | "gym" | "transit" | "other";

type SavedPlace = {
  geohash: string;
  label: string;
  type: PlaceType;
  addedAt: string;
};

const PLACE_TYPE_ORDER: PlaceType[] = [
  "home",
  "work",
  "gym",
  "transit",
  "other",
];

function placeTypeConfig(colors: ThemeColors) {
  const cfg: Record<
    PlaceType,
    { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }
  > = {
    home: { icon: "home-outline", color: colors.accent, label: "Home" },
    work: { icon: "business-outline", color: colors.warning, label: "Work" },
    gym: { icon: "barbell-outline", color: colors.error, label: "Gym" },
    transit: { icon: "bus-outline", color: colors.finance, label: "Transit" },
    other: { icon: "location-outline", color: colors.news, label: "Other" },
  };
  return cfg;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 8,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    headerSide: {
      width: 44,
      justifyContent: "center",
    },
    headerSideRight: {
      alignItems: "flex-end",
    },
    headerTitle: {
      flex: 1,
      fontSize: 20,
      fontWeight: "700",
      color: colors.textPrimary,
      textAlign: "center",
    },
    emptyWrap: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 32,
    },
    emptyTitle: {
      marginTop: 16,
      fontSize: 18,
      fontWeight: "700",
      color: colors.textPrimary,
      textAlign: "center",
    },
    emptySubtitle: {
      marginTop: 8,
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    primaryBtn: {
      marginTop: 24,
      backgroundColor: colors.accent,
      paddingVertical: 14,
      paddingHorizontal: 24,
      borderRadius: 12,
      minWidth: 200,
      alignItems: "center",
    },
    primaryBtnText: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textInverse,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 24,
    },
    placeCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    placeMiddle: {
      flex: 1,
      marginLeft: 12,
    },
    placeLabel: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    badgeRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      marginTop: 6,
    },
    typeBadge: {
      alignSelf: "flex-start",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      borderWidth: 1,
    },
    typeBadgeText: {
      fontSize: 11,
      fontWeight: "600",
    },
    geohashPreview: {
      marginTop: 4,
      fontSize: 11,
      color: colors.textTertiary,
    },
    formCard: {
      backgroundColor: colors.surface,
      marginHorizontal: 16,
      marginBottom: Platform.OS === "ios" ? 8 : 16,
      padding: 16,
      borderRadius: 16,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
      elevation: 8,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    formTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textPrimary,
    },
    formGeohash: {
      marginTop: 8,
      fontSize: 12,
      color: colors.textSecondary,
    },
    input: {
      marginTop: 12,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      color: colors.textPrimary,
      backgroundColor: colors.surfaceSecondary,
    },
    typeLabel: {
      marginTop: 14,
      fontSize: 13,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    typeRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 10,
    },
    typePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 999,
      borderWidth: 2,
    },
    typePillIdle: {
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    typePillText: {
      fontSize: 12,
      fontWeight: "600",
    },
    formActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 12,
      marginTop: 18,
    },
    cancelBtn: {
      paddingVertical: 10,
      paddingHorizontal: 16,
    },
    cancelBtnText: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    saveBtn: {
      backgroundColor: colors.accent,
      paddingVertical: 10,
      paddingHorizontal: 22,
      borderRadius: 10,
    },
    saveBtnDisabled: {
      opacity: 0.45,
    },
    saveBtnText: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.textInverse,
    },
  });
}

export default function PlacesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const PLACE_TYPE_CONFIG = useMemo(() => placeTypeConfig(colors), [colors]);
  const router = useRouter();
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [currentGeohash, setCurrentGeohash] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState("");
  const [selectedType, setSelectedType] = useState<PlaceType>("home");
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const loadPlaces = useCallback(() => {
    const raw = storage.getString(PLACES_DICT_KEY);
    if (!raw) {
      setPlaces([]);
      return;
    }
    try {
      const dict = JSON.parse(raw) as Record<string, SavedPlace>;
      const list = Object.values(dict);
      list.sort(
        (a, b) =>
          new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
      );
      setPlaces(list);
    } catch {
      setPlaces([]);
    }
  }, []);

  useEffect(() => {
    loadPlaces();
  }, [loadPlaces]);

  const savePlace = useCallback(
    (geohash: string, label: string, type: PlaceType) => {
      const trimmed = label.trim();
      if (!trimmed) return;

      const raw = storage.getString(PLACES_DICT_KEY);
      const dict: Record<string, SavedPlace> = raw
        ? (JSON.parse(raw) as Record<string, SavedPlace>)
        : {};

      dict[geohash] = {
        geohash,
        label: trimmed,
        type,
        addedAt: new Date().toISOString(),
      };

      storage.set(PLACES_DICT_KEY, JSON.stringify(dict));
      loadPlaces();
      setShowAddForm(false);
      setCurrentGeohash(null);
      setLabelInput("");
      setSelectedType("home");
    },
    [loadPlaces],
  );

  const deletePlace = useCallback(
    (geohash: string) => {
      Alert.alert(
        "Remove this place?",
        undefined,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Remove",
            style: "destructive",
            onPress: () => {
              const raw = storage.getString(PLACES_DICT_KEY);
              if (!raw) return;
              try {
                const dict = JSON.parse(raw) as Record<string, SavedPlace>;
                delete dict[geohash];
                storage.set(PLACES_DICT_KEY, JSON.stringify(dict));
                loadPlaces();
              } catch {
                /* ignore */
              }
            },
          },
        ],
        { cancelable: true },
      );
    },
    [loadPlaces],
  );

  const getCurrentLocation = useCallback(async () => {
    setIsGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location access needed",
          "Nexus uses your location to label places and run location-based automations when you arrive or leave. Please allow location access in Settings.",
        );
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;
      const geohash = ngeohash.encode(latitude, longitude, 7);
      setCurrentGeohash(geohash);
      setLabelInput("");
      setSelectedType("home");
      setShowAddForm(true);
    } catch {
      Alert.alert(
        "Could not get location",
        "Please try again in a moment or check that location services are enabled.",
      );
    } finally {
      setIsGettingLocation(false);
    }
  }, []);

  const canSave =
    !!currentGeohash && labelInput.trim().length > 0 && !isGettingLocation;

  const showEmpty = places.length === 0 && !showAddForm;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerSide}>
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back-outline" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.headerTitle} numberOfLines={1}>
            My Places
          </Text>
          <View style={[styles.headerSide, styles.headerSideRight]}>
            <TouchableOpacity
              onPress={() => void getCurrentLocation()}
              disabled={isGettingLocation}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Add place from current location"
            >
              {isGettingLocation ? (
                <ActivityIndicator color={colors.accent} size="small" />
              ) : (
                <Ionicons name="add-circle-outline" size={28} color={colors.accent} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {showEmpty ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="location-outline" size={56} color={colors.textSecondary} />
            <Text style={styles.emptyTitle}>No places saved yet</Text>
            <Text style={styles.emptySubtitle}>
              Save your home and work locations so Nexus can trigger automations
              when you arrive or leave.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => void getCurrentLocation()}
              disabled={isGettingLocation}
            >
              {isGettingLocation ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <Text style={styles.primaryBtnText}>Add current location</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {places.map((place) => {
              const cfg = PLACE_TYPE_CONFIG[place.type];
              const preview = place.geohash.slice(0, 7);
              return (
                <View key={place.geohash} style={styles.placeCard}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: `${cfg.color}22` },
                    ]}
                  >
                    <Ionicons name={cfg.icon} size={22} color={cfg.color} />
                  </View>
                  <View style={styles.placeMiddle}>
                    <Text style={styles.placeLabel}>{place.label}</Text>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.typeBadge,
                          { borderColor: cfg.color, backgroundColor: `${cfg.color}18` },
                        ]}
                      >
                        <Text style={[styles.typeBadgeText, { color: cfg.color }]}>
                          {cfg.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.geohashPreview}>{preview}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => deletePlace(place.geohash)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Delete place"
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        )}

        {showAddForm && currentGeohash ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Label this location</Text>
            <Text style={styles.formGeohash}>
              Location: {currentGeohash}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Home, Office, Gym"
              placeholderTextColor={colors.textTertiary}
              value={labelInput}
              onChangeText={setLabelInput}
              autoCorrect
            />
            <Text style={styles.typeLabel}>Type</Text>
            <View style={styles.typeRow}>
              {PLACE_TYPE_ORDER.map((t) => {
                const cfg = PLACE_TYPE_CONFIG[t];
                const selected = selectedType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setSelectedType(t)}
                    style={[
                      styles.typePill,
                      selected && {
                        borderColor: cfg.color,
                        backgroundColor: cfg.color,
                      },
                      !selected && styles.typePillIdle,
                    ]}
                  >
                    <Ionicons
                      name={cfg.icon}
                      size={16}
                      color={selected ? colors.textInverse : cfg.color}
                    />
                    <Text
                      style={[
                        styles.typePillText,
                        selected && { color: colors.textInverse },
                        !selected && { color: cfg.color },
                      ]}
                    >
                      {cfg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.formActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setShowAddForm(false);
                  setCurrentGeohash(null);
                  setLabelInput("");
                  setSelectedType("home");
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
                disabled={!canSave}
                onPress={() =>
                  currentGeohash &&
                  savePlace(currentGeohash, labelInput, selectedType)
                }
              >
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
