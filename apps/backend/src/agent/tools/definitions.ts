import { SchemaType, type FunctionDeclaration } from "@google/generative-ai";

/**
 * Gemini function declarations (replaces Anthropic tool definitions).
 */
export const GEMINI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "create_automation",
    description:
      "Create a new scheduled automation. Use for recurring future actions (e.g. daily reminders). Do not use for one-off actions.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["name", "schedule", "action_type", "notification_title", "notification_body"],
      properties: {
        name: { type: SchemaType.STRING },
        schedule: { type: SchemaType.STRING },
        action_type: {
          type: SchemaType.STRING,
          enum: ["notify", "health_digest", "finance_digest", "news_digest", "goal_check", "habit_nudge"],
        },
        notification_title: { type: SchemaType.STRING },
        notification_body: { type: SchemaType.STRING },
      },
    },
  },
  {
    name: "update_automation",
    description:
      "Update an existing automation's schedule/content/activation. Do not create new automations.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["automation_id"],
      properties: {
        automation_id: { type: SchemaType.STRING },
        schedule: { type: SchemaType.STRING },
        notification_title: { type: SchemaType.STRING },
        notification_body: { type: SchemaType.STRING },
        is_active: { type: SchemaType.BOOLEAN },
      },
    },
  },
  {
    name: "delete_automation",
    description: "Delete an automation. Use only when user explicitly asks to remove it.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["automation_id"],
      properties: { automation_id: { type: SchemaType.STRING } },
    },
  },
  {
    name: "send_notification_now",
    description: "Send a one-off notification immediately. Not for recurring schedules.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["title", "body", "category"],
      properties: {
        title: { type: SchemaType.STRING },
        body: { type: SchemaType.STRING },
        category: { type: SchemaType.STRING, enum: ["briefing", "alert", "reminder", "tip"] },
      },
    },
  },
  {
    name: "query_health",
    description: "Query aggregated health metrics for a time window.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["metric"],
      properties: {
        metric: {
          type: SchemaType.STRING,
          enum: ["sleep", "steps", "workout", "deep_work", "screen_time", "activity", "all"],
        },
        days: { type: SchemaType.INTEGER },
      },
    },
  },
  {
    name: "query_finance",
    description: "Query financial aggregates. Read-only.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["query_type"],
      properties: {
        query_type: {
          type: SchemaType.STRING,
          enum: ["spending_by_category", "subscriptions", "monthly_comparison", "goal_progress"],
        },
        category: { type: SchemaType.STRING },
        months_back: { type: SchemaType.INTEGER },
      },
    },
  },
  {
    name: "query_goals",
    description: "Retrieve user's goals for a domain.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["domain"],
      properties: {
        domain: { type: SchemaType.STRING, enum: ["health", "finance", "productivity"] },
      },
    },
  },
  {
    name: "update_goal",
    description: "Create or update a goal within a domain.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["domain", "title"],
      properties: {
        domain: { type: SchemaType.STRING, enum: ["health", "finance", "productivity"] },
        title: { type: SchemaType.STRING },
        target_value: { type: SchemaType.NUMBER },
        target_unit: { type: SchemaType.STRING },
        deadline: { type: SchemaType.STRING },
      },
    },
  },
  {
    name: "update_memory",
    description: "Store a durable memory about the user.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["type", "content", "importance"],
      properties: {
        type: { type: SchemaType.STRING, enum: ["fact", "preference", "pattern", "goal_update"] },
        content: { type: SchemaType.STRING },
        importance: { type: SchemaType.INTEGER },
        expires_in_days: { type: SchemaType.INTEGER },
      },
    },
  },
  {
    name: "delete_memory",
    description: "Delete a stored memory by id.",
    parameters: {
      type: SchemaType.OBJECT,
      required: ["memory_id"],
      properties: { memory_id: { type: SchemaType.STRING } },
    },
  },
];
