import {
  create_automation,
  update_automation,
  delete_automation,
  send_notification_now,
  query_health,
  query_finance,
  query_goals,
  update_goal,
  update_memory,
  delete_memory,
} from "./handlers.js";

type Handler = (input: any, userId: string) => Promise<object>;

const REGISTRY: Record<string, Handler> = {
  create_automation,
  update_automation,
  delete_automation,
  send_notification_now,
  query_health,
  query_finance,
  query_goals,
  update_goal,
  update_memory,
  delete_memory,
};

export async function executeTool(toolName: string, input: any, userId: string): Promise<object> {
  const handler = REGISTRY[toolName];
  if (!handler) {
    console.warn(`[tool:${toolName}] Unknown tool requested by user:${userId}`);
    return { error: `Unknown tool: ${toolName}` };
  }

  console.log(`[tool:${toolName}] user:${userId} input:${JSON.stringify(input)}`);
  try {
    const result = await handler(input, userId);
    const status = (result as any)?.error != null ? "error" : "success";
    console.log(`[tool:${toolName}] result:${status}`);
    return result;
  } catch (e: any) {
    console.error(`[tool:${toolName}] handler threw error for user:${userId}:`, e);
    return { error: e?.message ?? "Tool execution failed" };
  }
}

