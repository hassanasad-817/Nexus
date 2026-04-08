export type TemplateField = {
  type: "time" | "toggle" | "text" | "number" | "multiselect";
  label: string;
  key: string;
  default: string | boolean | string[];
  placeholder?: string;
  options?: string[];
};

/** `agentPrompt` must stay an in-memory function (arrow). Do not JSON-serialize templates. */
export type AutomationTemplate = {
  id: string;
  category:
    | "health"
    | "productivity"
    | "finance"
    | "smart_triggers"
    | "daily_life";
  icon: string;
  color: string;
  name: string;
  description: string;
  popular?: boolean;
  fields: TemplateField[];
  agentPrompt: (fields: Record<string, any>) => string;
};

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    id: "water_reminder",
    category: "health",
    icon: "water-outline",
    color: "#4a9eed",
    name: "Drink Water Reminder",
    description:
      "Reminds you to drink water every 2 hours during waking hours",
    popular: true,
    fields: [
      { type: "time", label: "Wake up time", key: "wakeTime", default: "07:00" },
      { type: "time", label: "Sleep time", key: "sleepTime", default: "22:00" },
      {
        type: "toggle",
        label: "Pause when driving",
        key: "pauseDriving",
        default: true,
      },
    ],
    agentPrompt: (f) =>
      `Create a water drinking reminder every 2 hours
     from ${f.wakeTime} to ${f.sleepTime}.
     ${f.pauseDriving ? "Skip reminders when I appear to be moving fast." : ""}`,
  },
  {
    id: "sleep_reminder",
    category: "health",
    icon: "moon-outline",
    color: "#8b5cf6",
    name: "Bedtime Wind Down",
    description: "Reminds you to put the phone down and prepare for sleep",
    fields: [
      { type: "time", label: "Bedtime", key: "bedtime", default: "22:30" },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.bedtime} send me a bedtime reminder.
     Tell me how many sleep hours I will get if I sleep now.`,
  },
  {
    id: "step_goal",
    category: "health",
    icon: "walk-outline",
    color: "#22c55e",
    name: "Daily Step Check-in",
    description:
      "Evening check on your step count with motivation if behind",
    fields: [
      {
        type: "number",
        label: "Daily step goal",
        key: "stepGoal",
        default: "8000",
      },
      {
        type: "time",
        label: "Check-in time",
        key: "checkTime",
        default: "18:00",
      },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.checkTime} check my step count.
     If I have less than ${f.stepGoal} steps tell me how many I need.
     If I hit the goal, celebrate briefly.`,
  },
  {
    id: "morning_brief",
    category: "productivity",
    icon: "sunny-outline",
    color: "#f59e0b",
    name: "Morning Briefing",
    description: "A personalised summary of your day every morning",
    popular: true,
    fields: [
      {
        type: "time",
        label: "Briefing time",
        key: "briefTime",
        default: "07:30",
      },
      {
        type: "multiselect",
        label: "Include in briefing",
        key: "includes",
        default: ["Step goal", "Top news"],
        options: [
          "Weather",
          "Step goal",
          "Top news",
          "Spending update",
          "Motivational quote",
        ],
      },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.briefTime} send me a morning briefing
     that includes: ${(f.includes as string[]).join(", ")}.`,
  },
  {
    id: "focus_session",
    category: "productivity",
    icon: "timer-outline",
    color: "#ef4444",
    name: "Focus Session Tracker",
    description: "Starts a 25-minute focus timer and checks in after",
    fields: [
      {
        type: "number",
        label: "Focus duration (minutes)",
        key: "duration",
        default: "25",
      },
    ],
    agentPrompt: (f) =>
      `When I say "start focus", send me a notification
     in ${f.duration} minutes saying my focus session is done.`,
  },
  {
    id: "weekly_review",
    category: "productivity",
    icon: "calendar-outline",
    color: "#06b6d4",
    name: "Weekly Life Review",
    description:
      "Sunday evening summary of your week across all domains",
    fields: [
      {
        type: "time",
        label: "Review time",
        key: "reviewTime",
        default: "20:00",
      },
    ],
    agentPrompt: (f) =>
      `Every Sunday at ${f.reviewTime} send me a weekly review
     summarising my sleep average, step count, spending, and goal progress.`,
  },
  {
    id: "spend_check",
    category: "finance",
    icon: "wallet-outline",
    color: "#22c55e",
    name: "Daily Spending Check",
    description: "Evening summary of what you spent today",
    fields: [
      {
        type: "time",
        label: "Check time",
        key: "checkTime",
        default: "21:00",
      },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.checkTime} send me a spending summary
     for today. Flag it if I exceeded my daily budget.`,
  },
  {
    id: "subscription_watch",
    category: "finance",
    icon: "sync-outline",
    color: "#f59e0b",
    name: "Subscription Watchdog",
    description: "Alerts you when new recurring charges are detected",
    fields: [],
    agentPrompt: () =>
      `Every Monday morning check my spending records for any
     new recurring charges this week and notify me with the merchant name and amount.`,
  },
  {
    id: "arrive_home",
    category: "smart_triggers",
    icon: "home-outline",
    color: "#8b5cf6",
    name: "When I Arrive Home",
    description: "Trigger an action when you arrive at your home location",
    fields: [
      {
        type: "text",
        label: "What should happen when you arrive home?",
        key: "action",
        default: "",
        placeholder: "e.g. Remind me to check my emails",
      },
    ],
    agentPrompt: (f) =>
      `Create a location-based automation: when I arrive
     at my home location, ${f.action}.`,
  },
  {
    id: "sleep_mode",
    category: "smart_triggers",
    icon: "moon-outline",
    color: "#4a9eed",
    name: "Sleep Mode",
    description: "Suppress non-urgent notifications while you sleep",
    fields: [
      {
        type: "time",
        label: "Sleep start",
        key: "sleepStart",
        default: "22:00",
      },
      {
        type: "time",
        label: "Wake time",
        key: "wakeEnd",
        default: "07:00",
      },
    ],
    agentPrompt: (f) =>
      `Between ${f.sleepStart} and ${f.wakeEnd} suppress all
      non-urgent notifications. Only allow urgent alerts through.`,
  },
  {
    id: "news_digest",
    category: "daily_life",
    icon: "newspaper-outline",
    color: "#ec4899",
    name: "AI News Digest",
    description: "Daily summary of news on topics you care about",
    popular: true,
    fields: [
      {
        type: "text",
        label: "Topics (comma separated)",
        key: "topics",
        default: "",
        placeholder: "e.g. Technology, Pakistan, Football",
      },
      {
        type: "time",
        label: "Delivery time",
        key: "deliveryTime",
        default: "08:00",
      },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.deliveryTime} find the top 3 news
      stories about: ${f.topics}. Summarise each in 2 sentences.`,
  },
  {
    id: "habit_streak",
    category: "daily_life",
    icon: "flame-outline",
    color: "#ef4444",
    name: "Habit Streak Keeper",
    description: "Daily check-in for a habit you want to build",
    fields: [
      {
        type: "text",
        label: "What habit do you want to track?",
        key: "habit",
        default: "",
        placeholder: "e.g. Read for 20 minutes",
      },
      {
        type: "time",
        label: "Reminder time",
        key: "reminderTime",
        default: "20:00",
      },
    ],
    agentPrompt: (f) =>
      `Every day at ${f.reminderTime} remind me to: ${f.habit}.
      Tell me how many days in a row I have done it.`,
  },
];
