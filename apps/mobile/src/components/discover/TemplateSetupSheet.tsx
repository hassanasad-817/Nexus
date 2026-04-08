import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Switch,
  StyleSheet,
  Platform,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
  Alert,
} from "react-native";
import type { AutomationTemplate } from "@/data/automation-templates";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "@/theme/ThemeContext";

const SCREEN_HEIGHT = Dimensions.get("window").height;

/** Parse "HH:mm" into a Date for DateTimePicker (today’s calendar date, given time). */
function parseTimeToDate(timeStr: string): Date {
  const [hours, minutes] = (timeStr || "08:00").split(":").map(Number);
  const d = new Date();
  d.setHours(hours || 8, minutes || 0, 0, 0);
  return d;
}

type Props = {
  template: AutomationTemplate | null;
  onClose: () => void;
};

export default function TemplateSetupSheet({ template, onClose }: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [showPickers, setShowPickers] = useState<Record<string, boolean>>({});
  const [focusedFieldKey, setFocusedFieldKey] = useState<string | null>(null);
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    if (!template) return;
    const initial: Record<string, unknown> = {};
    template.fields.forEach((field) => {
      if (field.type === "multiselect") {
        initial[field.key] = [...(field.default as string[])];
      } else {
        initial[field.key] = field.default;
      }
    });
    setFieldValues(initial);
    setShowPickers({});
    setFocusedFieldKey(null);
  }, [template?.id]);

  useEffect(() => {
    if (!template) return;
    translateY.setValue(SCREEN_HEIGHT);
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  }, [template?.id, translateY]);

  const toggleMultiselect = useCallback((key: string, option: string) => {
    setFieldValues((prev) => {
      const cur = [...((prev[key] as string[]) ?? [])];
      const idx = cur.indexOf(option);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(option);
      return { ...prev, [key]: cur };
    });
  }, []);

  const handleClose = useCallback(() => {
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(() => onClose());
  }, [onClose, translateY]);

  const handleCreate = useCallback(() => {
    if (!template) return;
    if (typeof template.agentPrompt !== "function") {
      console.error(
        "agentPrompt is not a function for template:",
        template.id,
      );
      Alert.alert(
        "Setup Error",
        "This template configuration is invalid. Please try another template.",
      );
      return;
    }
    try {
      const prompt = template.agentPrompt(
        fieldValues as Record<string, unknown>,
      );
      onClose();
      setTimeout(() => {
        router.push({
          pathname: "/(app)/chat",
          params: { message: encodeURIComponent(prompt) },
        });
      }, 300);
    } catch (err) {
      console.error("Template agentPrompt execution failed:", err);
      Alert.alert(
        "Setup Error",
        "Failed to generate automation. Please try again.",
      );
    }
  }, [template, fieldValues, onClose, router]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        scrollContent: {
          paddingHorizontal: 20,
          paddingBottom: 32,
        },
        header: {
          alignItems: "center",
          paddingTop: 8,
        },
        title: {
          fontSize: 22,
          fontWeight: "700",
          color: colors.textPrimary,
          marginTop: 12,
          textAlign: "center",
        },
        description: {
          fontSize: 15,
          color: colors.textSecondary,
          marginTop: 8,
          textAlign: "center",
          paddingHorizontal: 8,
        },
        divider: {
          height: 1,
          backgroundColor: colors.border,
          width: "100%",
          marginTop: 16,
          marginBottom: 8,
        },
        form: {
          gap: 16,
        },
        fieldBlock: {
          marginBottom: 4,
        },
        fieldLabel: {
          fontSize: 14,
          color: colors.textSecondary,
          marginBottom: 8,
        },
        timeTouchable: {
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceSecondary,
        },
        timeValue: {
          fontSize: 16,
          color: colors.textPrimary,
          fontVariant: ["tabular-nums"],
        },
        toggleRow: {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingVertical: 4,
        },
        toggleLabel: {
          flex: 1,
          fontSize: 15,
          color: colors.textPrimary,
          marginRight: 12,
        },
        input: {
          height: 48,
          borderRadius: 10,
          borderWidth: 1,
          paddingHorizontal: 12,
          fontSize: 16,
          color: colors.textPrimary,
        },
        pillWrap: {
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
        },
        pill: {
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 20,
          borderWidth: 1,
        },
        pillSelected: {
          backgroundColor: colors.accentLight,
          borderColor: colors.accent,
        },
        pillIdle: {
          backgroundColor: colors.surfaceSecondary,
          borderColor: colors.border,
        },
        pillTextSelected: {
          color: colors.primaryLight,
          fontSize: 14,
          fontWeight: "500",
        },
        pillTextIdle: {
          color: colors.textSecondary,
          fontSize: 14,
        },
        createBtn: {
          marginTop: 24,
          height: 52,
          borderRadius: 14,
          backgroundColor: colors.primary,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        },
        createBtnText: {
          fontSize: 17,
          fontWeight: "700",
          color: colors.textInverse,
        },
      }),
    [colors],
  );

  if (!template) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          justifyContent: "flex-end",
        }}
      >
        <TouchableOpacity
          style={{ flex: 1 }}
          activeOpacity={1}
          onPress={handleClose}
        />
        <Animated.View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: SCREEN_HEIGHT * 0.92,
            transform: [{ translateY }],
          }}
        >
          <View
            style={{
              alignItems: "center",
              paddingTop: 12,
              paddingBottom: 8,
            }}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.border,
              }}
            />
          </View>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <Ionicons
                name={template.icon as keyof typeof Ionicons.glyphMap}
                size={36}
                color={template.color}
              />
              <Text style={styles.title}>{template.name}</Text>
              <Text style={styles.description}>{template.description}</Text>
              <View style={styles.divider} />
            </View>

            <View style={styles.form}>
              {template.fields.map((field) => (
                <View key={field.key} style={styles.fieldBlock}>
                  {field.type === "time" && (
                    <>
                      <Text style={styles.fieldLabel}>{field.label}</Text>
                      <TouchableOpacity
                        style={{
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: 10,
                          height: 48,
                          paddingHorizontal: 12,
                          justifyContent: "center",
                          backgroundColor: colors.surfaceSecondary,
                        }}
                        onPress={() =>
                          setShowPickers((prev) => ({
                            ...prev,
                            [field.key]: true,
                          }))
                        }
                      >
                        <Text style={styles.timeValue}>
                          {String(fieldValues[field.key] ?? field.default)}
                        </Text>
                      </TouchableOpacity>
                      {showPickers[field.key] ? (
                        <>
                          <DateTimePicker
                            value={parseTimeToDate(
                              String(fieldValues[field.key] ?? field.default),
                            )}
                            mode="time"
                            display={
                              Platform.OS === "ios" ? "spinner" : "default"
                            }
                            onChange={(event, date) => {
                              if (Platform.OS === "android") {
                                setShowPickers((prev) => ({
                                  ...prev,
                                  [field.key]: false,
                                }));
                                if (event.type === "dismissed") {
                                  return;
                                }
                              }
                              if (date) {
                                const hours = date
                                  .getHours()
                                  .toString()
                                  .padStart(2, "0");
                                const mins = date
                                  .getMinutes()
                                  .toString()
                                  .padStart(2, "0");
                                setFieldValues((prev) => ({
                                  ...prev,
                                  [field.key]: `${hours}:${mins}`,
                                }));
                              }
                            }}
                          />
                          {Platform.OS === "ios" ? (
                            <TouchableOpacity
                              style={{ marginTop: 8, alignSelf: "flex-end" }}
                              onPress={() =>
                                setShowPickers((prev) => ({
                                  ...prev,
                                  [field.key]: false,
                                }))
                              }
                            >
                              <Text
                                style={{
                                  fontSize: 16,
                                  fontWeight: "600",
                                  color: colors.accent,
                                }}
                              >
                                Done
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  )}

                  {field.type === "toggle" && (
                    <View style={styles.toggleRow}>
                      <Text style={styles.toggleLabel}>{field.label}</Text>
                      <Switch
                        value={Boolean(fieldValues[field.key])}
                        onValueChange={(v) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: v }))
                        }
                        trackColor={{ false: colors.border, true: colors.accentLight }}
                        thumbColor={
                          fieldValues[field.key] ? colors.accent : colors.textTertiary
                        }
                      />
                    </View>
                  )}

                  {field.type === "text" && (
                    <>
                      <Text style={styles.fieldLabel}>{field.label}</Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            borderColor:
                              focusedFieldKey === field.key
                                ? colors.accent
                                : colors.border,
                            backgroundColor: colors.surfaceSecondary,
                          },
                        ]}
                        placeholder={field.placeholder}
                        placeholderTextColor={colors.textTertiary}
                        value={String(fieldValues[field.key] ?? "")}
                        onChangeText={(t) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: t }))
                        }
                        onFocus={() => setFocusedFieldKey(field.key)}
                        onBlur={() => setFocusedFieldKey(null)}
                      />
                    </>
                  )}

                  {field.type === "number" && (
                    <>
                      <Text style={styles.fieldLabel}>{field.label}</Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            borderColor:
                              focusedFieldKey === field.key
                                ? colors.accent
                                : colors.border,
                            backgroundColor: colors.surfaceSecondary,
                          },
                        ]}
                        placeholder={field.placeholder}
                        placeholderTextColor={colors.textTertiary}
                        keyboardType="number-pad"
                        value={String(fieldValues[field.key] ?? "")}
                        onChangeText={(t) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: t }))
                        }
                        onFocus={() => setFocusedFieldKey(field.key)}
                        onBlur={() => setFocusedFieldKey(null)}
                      />
                    </>
                  )}

                  {field.type === "multiselect" && field.options && (
                    <>
                      <Text style={styles.fieldLabel}>{field.label}</Text>
                      <View style={styles.pillWrap}>
                        {field.options.map((opt) => {
                          const selected = (
                            (fieldValues[field.key] as string[]) ?? []
                          ).includes(opt);
                          return (
                            <TouchableOpacity
                              key={opt}
                              onPress={() =>
                                toggleMultiselect(field.key, opt)
                              }
                              style={[
                                styles.pill,
                                selected ? styles.pillSelected : styles.pillIdle,
                              ]}
                            >
                              <Text
                                style={
                                  selected
                                    ? styles.pillTextSelected
                                    : styles.pillTextIdle
                                }
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </>
                  )}
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.createBtn}
              onPress={handleCreate}
              activeOpacity={0.85}
            >
              <Ionicons name="flash" size={18} color={colors.textInverse} />
              <Text style={styles.createBtnText}>Create Automation</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
