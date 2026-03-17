import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";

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

  const [minute, hour, dom, month, dow] = parts;
  const h = parseInt(hour);
  const m = parseInt(minute);
  const safeH = isNaN(h) ? 8 : h;
  const safeM = isNaN(m) ? 0 : m;

  // Monthly
  if (dom !== "*" && !isNaN(parseInt(dom))) {
    return {
      repeatType: "monthly",
      selectedDays: Array(7).fill(false),
      hour: safeH,
      minute: safeM,
    };
  }

  // Specific days (comma-separated or range)
  if (dow !== "*") {
    const dayIndices = dow
      .split(",")
      .map((d) => {
        if (d.includes("-")) {
          // range like 1-5: expand it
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

  // Daily (default)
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

  // daily
  return `${m} ${h} * * *`;
}

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export default function CronPicker({ value, onChange }: Props) {
  const [state, setState] = useState<CronState>(() => parseCronToState(value));
  const [showPicker, setShowPicker] = useState(false);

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
    <View className="mt-3 rounded-2xl bg-[#F9FAFB] px-4 py-3">
      <Text className="mb-2 text-sm font-semibold text-[#0D1B2A]">
        Schedule
      </Text>
      <View className="mb-3 flex-row rounded-full bg-white p-1">
        {[
          { key: "daily", label: "Every day" },
          { key: "specific", label: "Specific days" },
          { key: "monthly", label: "Monthly" },
        ].map((opt) => {
          const active = state.repeatType === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setRepeatType(opt.key as any)}
              className={`flex-1 items-center justify-center rounded-full py-1 ${
                active ? "bg-[#0D1B2A]" : ""
              }`}
            >
              <Text
                className={`text-xs ${
                  active ? "text-white" : "text-[#0D1B2A]"
                }`}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {state.repeatType === "specific" && (
        <View className="mb-3 flex-row justify-between">
          {DAY_LABELS.map((d, idx) => {
            const active = state.selectedDays[idx];
            return (
              <TouchableOpacity
                key={d}
                onPress={() => toggleDay(idx)}
                className={`h-8 w-8 items-center justify-center rounded-full ${
                  active ? "bg-[#0D1B2A]" : "border border-[#0D1B2A]"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? "text-white" : "text-[#0D1B2A]"
                  }`}
                >
                  {d}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View className="mb-3">
        <Text className="mb-1 text-xs text-slate-600">At</Text>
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
            className="w-32 rounded-full border border-[#0D1B2A] px-3 py-2"
          >
            <Text className="text-sm text-[#0D1B2A]">{timeLabel}</Text>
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

      <Text className="mt-1 text-center text-sm font-semibold text-[#0D1B2A]">
        {preview}
      </Text>
    </View>
  );
}

