import { useEffect, useState, useMemo } from "react";
import { View, Text, TouchableOpacity, Platform, StyleSheet } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/theme/ThemeContext";

type Props = {
  value: string;
  onChange: (cronString: string) => void;
};

type CronState = {
  repeatType: "daily" | "specific" | "monthly";
  selectedDays: boolean[];
  hour: number;
  minute: number;
};

const defaultState: CronState = {
  repeatType: "daily",
  selectedDays: Array(7).fill(false),
  hour: 8,
  minute: 0,
};

function parseCronToState(cron: string): CronState {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return defaultState;

  const [minute, hour, dom, _month, dow] = parts;
  const h = parseInt(hour);
  const m = parseInt(minute);
  const safeH = isNaN(h) ? 8 : h;
  const safeM = isNaN(m) ? 0 : m;

  if (dom !== "*" && !isNaN(parseInt(dom))) {
    return {
      repeatType: "monthly",
      selectedDays: Array(7).fill(false),
      hour: safeH,
      minute: safeM,
    };
  }

  if (dow !== "*") {
    const dayIndices = dow
      .split(",")
      .map((d) => {
        if (d.includes("-")) {
          const [start, end] = d.split("-").map(Number);
          return Array.from({ length: end - start + 1 }, (_, i) => start + i);
        }
        return [parseInt(d)];
      })
      .flat();
    const selectedDays = Array(7).fill(false);
    dayIndices.forEach((i) => {
      if (i >= 0 && i <= 6) selectedDays[i] = true;
    });
    return {
      repeatType: "specific",
      selectedDays,
      hour: safeH,
      minute: safeM,
    };
  }

  return {
    repeatType: "daily",
    selectedDays: Array(7).fill(false),
    hour: safeH,
    minute: safeM,
  };
}

function encodeToCron(state: CronState): string {
  const { repeatType, selectedDays, hour, minute } = state;
  const h = Math.max(0, Math.min(23, hour));
  const m = Math.max(0, Math.min(59, minute));

  if (repeatType === "monthly") {
    return `${m} ${h} 1 * *`;
  }

  if (repeatType === "specific") {
    const days: number[] = [];
    selectedDays.forEach((v, idx) => {
      if (v) days.push(idx);
    });
    const dow = days.length ? days.join(",") : "*";
    return `${m} ${h} * * ${dow}`;
  }

  return `${m} ${h} * * *`;
}

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export default function CronPicker({ value, onChange }: Props) {
  const { colors } = useTheme();
  const [state, setState] = useState<CronState>(() => parseCronToState(value));
  const [showPicker, setShowPicker] = useState(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        wrap: {
          marginTop: 12,
          borderRadius: 16,
          backgroundColor: colors.surfaceSecondary,
          paddingHorizontal: 16,
          paddingVertical: 12,
        },
        sectionTitle: {
          marginBottom: 8,
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
        segmentOuter: {
          marginBottom: 12,
          flexDirection: "row",
          borderRadius: 999,
          backgroundColor: colors.surface,
          padding: 4,
        },
        segmentBtn: {
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          paddingVertical: 4,
        },
        segmentBtnActive: {
          backgroundColor: colors.primary,
        },
        segmentLabel: {
          fontSize: 12,
        },
        dayRow: {
          marginBottom: 12,
          flexDirection: "row",
          justifyContent: "space-between",
        },
        dayBtn: {
          height: 32,
          width: 32,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 999,
          borderWidth: 1,
        },
        dayLabel: {
          fontSize: 12,
          fontWeight: "600",
        },
        atLabel: {
          marginBottom: 4,
          fontSize: 12,
          color: colors.textSecondary,
        },
        timeBtn: {
          width: 128,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: colors.primary,
          paddingHorizontal: 12,
          paddingVertical: 8,
        },
        timeBtnText: {
          fontSize: 14,
          color: colors.textPrimary,
        },
        preview: {
          marginTop: 4,
          textAlign: "center",
          fontSize: 14,
          fontWeight: "600",
          color: colors.textPrimary,
        },
      }),
    [colors],
  );

  useEffect(() => {
    const cron = encodeToCron(state);
    onChange(cron);
  }, [state, onChange]);

  const setRepeatType = (repeatType: CronState["repeatType"]) => {
    setState((s) => ({ ...s, repeatType }));
  };

  const toggleDay = (idx: number) => {
    setState((s) => {
      const next = [...s.selectedDays];
      next[idx] = !next[idx];
      return { ...s, selectedDays: next };
    });
  };

  const onTimeChange = (_: any, date?: Date) => {
    if (!date) {
      setShowPicker(false);
      return;
    }
    setShowPicker(false);
    setState((s) => ({
      ...s,
      hour: date.getHours(),
      minute: date.getMinutes(),
    }));
  };

  const timeLabel = (() => {
    const d = new Date();
    d.setHours(state.hour, state.minute, 0, 0);
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  })();

  const preview = (() => {
    if (state.repeatType === "monthly") {
      return `On the 1st of every month at ${timeLabel}`;
    }
    if (state.repeatType === "specific") {
      const days = state.selectedDays
        .map((v, i) => (v ? DAY_LABELS[i] : null))
        .filter(Boolean)
        .join(" ");
      return `On ${days || "selected days"} at ${timeLabel}`;
    }
    return `Every day at ${timeLabel}`;
  })();

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionTitle}>Schedule</Text>
      <View style={styles.segmentOuter}>
        {[
          { key: "daily", label: "Every day" },
          { key: "specific", label: "Specific days" },
          { key: "monthly", label: "Monthly" },
        ].map((opt) => {
          const active = state.repeatType === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setRepeatType(opt.key as CronState["repeatType"])}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            >
              <Text
                style={[
                  styles.segmentLabel,
                  {
                    color: active ? colors.textInverse : colors.textPrimary,
                  },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {state.repeatType === "specific" && (
        <View style={styles.dayRow}>
          {DAY_LABELS.map((d, idx) => {
            const active = state.selectedDays[idx];
            return (
              <TouchableOpacity
                key={`${d}-${idx}`}
                onPress={() => toggleDay(idx)}
                style={[
                  styles.dayBtn,
                  {
                    backgroundColor: active ? colors.primary : "transparent",
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayLabel,
                    {
                      color: active ? colors.textInverse : colors.textPrimary,
                    },
                  ]}
                >
                  {d}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View className="mb-3">
        <Text style={styles.atLabel}>At</Text>
        {Platform.OS === "ios" ? (
          <DateTimePicker
            mode="time"
            display="spinner"
            value={new Date(
              0,
              0,
              0,
              state.hour,
              state.minute,
              0,
              0,
            )}
            onChange={onTimeChange}
          />
        ) : (
          <TouchableOpacity
            onPress={() => setShowPicker(true)}
            style={styles.timeBtn}
          >
            <Text style={styles.timeBtnText}>{timeLabel}</Text>
          </TouchableOpacity>
        )}
        {showPicker && Platform.OS !== "ios" && (
          <DateTimePicker
            mode="time"
            value={new Date(
              0,
              0,
              0,
              state.hour,
              state.minute,
              0,
              0,
            )}
            onChange={onTimeChange}
          />
        )}
      </View>

      <Text style={styles.preview}>{preview}</Text>
    </View>
  );
}
