import { create } from "zustand";
import { getMMKVStorage } from "@/utils/mmkv";

const storage = getMMKVStorage();
const KEY = "onboarding:state";

export type Domain = "health" | "finance" | "productivity" | "news";

export interface GoalsState {
  healthPrimary?: string;
  /** Stored in cm; set from onboarding health metrics when provided */
  height_cm?: number;
  weight_kg?: number;
  financePrimary?: string;
  financeTargetAmount?: number;
  financeTargetDate?: string;
  productivityPrimary?: string;
  newsTopics?: string[];
}

interface OnboardingState {
  selectedDomains: Domain[];
  goals: GoalsState;
  notificationPrefs: {
    briefingTime: string; // HH:MM
    quietFrom: string;
    quietUntil: string;
    style: "summary" | "detailed" | "minimal";
    allowUrgentBypass: boolean;
  };
  currentStep: number;
  isComplete: boolean;

  hydrate: () => void;
  toggleDomain: (d: Domain) => void;
  setGoals: (g: GoalsState) => void;
  setNotificationPrefs: (
    prefs: Partial<OnboardingState["notificationPrefs"]>,
  ) => void;
  nextStep: () => void;
  complete: () => void;
}

function persist(state: OnboardingState) {
  const { selectedDomains, goals, notificationPrefs, currentStep, isComplete } =
    state;
  storage.set(
    KEY,
    JSON.stringify({
      selectedDomains,
      goals,
      notificationPrefs,
      currentStep,
      isComplete,
    }),
  );
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  selectedDomains: [],
  goals: {},
  notificationPrefs: {
    briefingTime: "08:00",
    quietFrom: "22:00",
    quietUntil: "07:00",
    style: "detailed",
    allowUrgentBypass: false,
  },
  currentStep: 1,
  isComplete: false,

  hydrate() {
    const raw = storage.getString(KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      set((s) => ({
        ...s,
        selectedDomains: parsed.selectedDomains ?? [],
        goals: parsed.goals ?? {},
        notificationPrefs:
          parsed.notificationPrefs ??
          {
            briefingTime: "08:00",
            quietFrom: "22:00",
            quietUntil: "07:00",
            style: "detailed",
            allowUrgentBypass: false,
          },
        currentStep: parsed.currentStep ?? 1,
        isComplete: parsed.isComplete ?? false,
      }));
    } catch {
      // ignore
    }
  },

  toggleDomain(d) {
    set((s) => {
      const exists = s.selectedDomains.includes(d);
      const selected = exists
        ? s.selectedDomains.filter((x) => x !== d)
        : [...s.selectedDomains, d];
      const next = { ...s, selectedDomains: selected };
      persist(next);
      return next;
    });
  },

  setGoals(g) {
    set((s) => {
      const next = { ...s, goals: { ...s.goals, ...g } };
      persist(next);
      return next;
    });
  },

  setNotificationPrefs(prefs) {
    set((s) => {
      const next = {
        ...s,
        notificationPrefs: { ...s.notificationPrefs, ...prefs },
      };
      persist(next);
      return next;
    });
  },

  nextStep() {
    set((s) => {
      const next = { ...s, currentStep: Math.min(s.currentStep + 1, 4) };
      persist(next);
      return next;
    });
  },

  complete() {
    const current = get();
    const next: OnboardingState = {
      ...current,
      currentStep: 4,
      isComplete: true,
      selectedDomains: current.selectedDomains,
      goals: current.goals,
      notificationPrefs: current.notificationPrefs,
      hydrate: current.hydrate,
      toggleDomain: current.toggleDomain,
      setGoals: current.setGoals,
      setNotificationPrefs: current.setNotificationPrefs,
      nextStep: current.nextStep,
      complete: current.complete,
    };
    persist(next);
    set(next);
  },
}));

