import type { Response } from "express";
import { Anthropic } from "@anthropic-ai/sdk";
import { pg } from "../config/db.js";
import { assembleContext, fetchConversationHistory } from "./context-assembler.js";
import { TOOL_DEFINITIONS } from "./tools/definitions.js";
import { executeTool } from "./tools/registry.js";

type AnthropicMessage = Anthropic.Messages.MessageParam;
type ToolResult = Record<string, unknown>;

const MAX_TOOL_ROUNDS = 5;

function sendSse(res: Response, type: string, data: unknown): void {
  res.write(`event: ${type}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
});

export async function processMessage(userId: string, userMessage: string, res: Response): Promise<void> {
  let finalText = "";

  try {
    const [context, history] = await Promise.all([
      assembleContext(userId),
      fetchConversationHistory(userId),
    ]);

    const { systemPrompt } = context;

    await pg.query(
      `INSERT INTO conversation_history (user_id, role, content)
       VALUES ($1, 'user', $2)`,
      [userId, userMessage],
    );

    const messages: AnthropicMessage[] = [
      ...history
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: [{ type: "text", text: m.content }] as Anthropic.Messages.TextBlockParam[],
        })),
      {
        role: "user",
        content: [{ type: "text", text: userMessage }],
      },
    ];

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    // @ts-expect-error flushHeaders may exist depending on runtime
    if (typeof res.flushHeaders === "function") {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      res.flushHeaders();
    }

    let rounds = 0;

    while (rounds < MAX_TOOL_ROUNDS) {
      const response = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20250514",
        max_tokens: 1024,
        system: systemPrompt,
        tools: TOOL_DEFINITIONS,
        tool_choice: { type: "auto" },
        messages,
      });

      const stopReason = response.stop_reason;
      const content = response.content;

      const toolUses = content.filter(
        (b): b is Anthropic.Messages.ToolUseBlock =>
          b.type === "tool_use",
      );
      const textBlocks = content.filter(
        (b): b is Anthropic.Messages.TextBlock =>
          b.type === "text",
      );

      if ((stopReason === "end_turn" || stopReason === "stop") && toolUses.length === 0) {
        const text = textBlocks.map((b) => b.text).join(" ");
        finalText = text;

        for (const word of text.split(/\s+/)) {
          if (!word) continue;
          sendSse(res, "text", { delta: `${word} ` });
        }
        break;
      }

      if (toolUses.length > 0) {
        messages.push({
          role: "assistant",
          content,
        });

        for (const tu of toolUses) {
          sendSse(res, "tool_start", {
            id: tu.id,
            tool: tu.name,
            input: tu.input,
          });
        }

        const results: ToolResult[] = await Promise.all(
          toolUses.map((tu) => executeTool(tu.name, tu.input, userId)),
        );

        toolUses.forEach((tu, index) => {
          sendSse(res, "tool_done", {
            id: tu.id,
            tool: tu.name,
            result: results[index],
          });
        });

        const toolResultContent: Anthropic.Messages.ToolResultBlockParam[] = toolUses.map(
          (tu, index) => ({
            type: "tool_result",
            tool_use_id: tu.id,
            content: [
              {
                type: "text",
                text: JSON.stringify(results[index]),
              },
            ],
          }),
        );

        messages.push({
          role: "user",
          content: toolResultContent,
        });

        rounds += 1;
        continue;
      }

      const fallback = textBlocks.map((b) => b.text).join(" ");
      finalText = fallback;
      for (const word of fallback.split(/\s+/)) {
        if (!word) continue;
        sendSse(res, "text", { delta: `${word} ` });
      }
      break;
    }

    if (!finalText) {
      const forced = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20250514",
        max_tokens: 1024,
        system: context.systemPrompt,
        tools: TOOL_DEFINITIONS,
        tool_choice: { type: "none" },
        messages,
      });
      const textBlocks = forced.content.filter(
        (b): b is Anthropic.Messages.TextBlock =>
          b.type === "text",
      );
      finalText = textBlocks.map((b) => b.text).join(" ");
      for (const word of finalText.split(/\s+/)) {
        if (!word) continue;
        sendSse(res, "text", { delta: `${word} ` });
      }
    }

    await pg.query(
      `INSERT INTO conversation_history (user_id, role, content)
       VALUES ($1, 'assistant', $2)`,
      [userId, finalText],
    );

    sendSse(res, "done", { ok: true });
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Agent error";
    try {
      sendSse(res, "error", { error: message });
      sendSse(res, "done", { ok: false });
      res.end();
    } catch {
      // headers may not have been sent; nothing else to do
    }
  }
}

