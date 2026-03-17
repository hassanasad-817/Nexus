import type { Messages } from "@anthropic-ai/sdk";

type Tool = Messages.Tool;

export const TOOL_DEFINITIONS: Tool[] = [
  {
    name: "create_automation",
    description:
      "Create a new scheduled automation. Use for recurring future actions (e.g. daily reminders). Do not use for one-off actions.",
    input_schema: {
      type: "object",
      required: ["name", "schedule", "action_type", "notification_title", "notification_body"],
      properties: {
        name: { type: "string" },
        schedule: { type: "string" },
        action_type: {
          type: "string",
          enum: ["notify", "health_digest", "finance_digest", "news_digest", "goal_check", "habit_nudge"],
        },
        notification_title: { type: "string" },
        notification_body: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_automation",
    description:
      "Update an existing automation's schedule/content/activation. Do not create new automations.",
    input_schema: {
      type: "object",
      required: ["automation_id"],
      properties: {
        automation_id: { type: "string" },
        schedule: { type: "string" },
        notification_title: { type: "string" },
        notification_body: { type: "string" },
        is_active: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "delete_automation",
    description: "Delete an automation. Use only when user explicitly asks to remove it.",
    input_schema: {
      type: "object",
      required: ["automation_id"],
      properties: { automation_id: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "send_notification_now",
    description: "Send a one-off notification immediately. Not for recurring schedules.",
    input_schema: {
      type: "object",
      required: ["title", "body", "category"],
      properties: {
        title: { type: "string" },
        body: { type: "string" },
        category: { type: "string", enum: ["briefing", "alert", "reminder", "tip"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "query_health",
    description: "Query aggregated health metrics for a time window.",
    input_schema: {
      type: "object",
      required: ["metric"],
      properties: {
        metric: { type: "string", enum: ["sleep", "steps", "deep_work", "activity", "screen_time"] },
        days: { type: "integer", minimum: 1, maximum: 60 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "query_finance",
    description: "Query financial aggregates. Read-only.",
    input_schema: {
      type: "object",
      required: ["query_type"],
      properties: {
        query_type: {
          type: "string",
          enum: ["spending_by_category", "subscriptions", "monthly_comparison", "goal_progress"],
        },
        category: { type: "string" },
        months_back: { type: "integer", minimum: 1, maximum: 12 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "query_goals",
    description: "Retrieve user's goals for a domain.",
    input_schema: {
      type: "object",
      required: ["domain"],
      properties: { domain: { type: "string", enum: ["health", "finance", "productivity"] } },
      additionalProperties: false,
    },
  },
  {
    name: "update_goal",
    description: "Create or update a goal within a domain.",
    input_schema: {
      type: "object",
      required: ["domain", "title"],
      properties: {
        domain: { type: "string", enum: ["health", "finance", "productivity"] },
        title: { type: "string" },
        target_value: { type: "number" },
        target_unit: { type: "string" },
        deadline: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_memory",
    description: "Store a durable memory about the user.",
    input_schema: {
      type: "object",
      required: ["type", "content", "importance"],
      properties: {
        type: { type: "string", enum: ["fact", "preference", "pattern", "goal_update"] },
        content: { type: "string" },
        importance: { type: "integer", minimum: 1, maximum: 5 },
        expires_in_days: { type: "integer", minimum: 1, maximum: 365 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "delete_memory",
    description: "Delete a stored memory by id.",
    input_schema: {
      type: "object",
      required: ["memory_id"],
      properties: { memory_id: { type: "string" } },
      additionalProperties: false,
    },
  },
];

