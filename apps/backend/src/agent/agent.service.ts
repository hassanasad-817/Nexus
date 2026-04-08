import type { Content } from "@google/generative-ai";
import type { Response } from "express";
import { pg } from "../config/db.js";
import { assembleContext, fetchConversationHistory } from "./context-assembler.js";
import { GEMINI_TOOL_DECLARATIONS } from "./tools/definitions.js";
import { executeTool } from "./tools/registry.js";
import { runGeminiToolLoop } from "../lib/gemini.js";

const MAX_TOOL_ROUNDS = 5;

function sendSse(res: Response, type: string, data: unknown): void {
  res.write(`event: ${type}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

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

    const geminiHistory: Content[] = history
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      }));

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    const resWithFlush = res as typeof res & { flushHeaders?: () => void };
    if (typeof resWithFlush.flushHeaders === "function") {
      resWithFlush.flushHeaders();
    }

    finalText = await runGeminiToolLoop({
      systemPrompt,
      history: geminiHistory,
      userMessage,
      tools: GEMINI_TOOL_DECLARATIONS,
      maxRounds: MAX_TOOL_ROUNDS,
      executeTool: (name, args) => executeTool(name, args, userId),
      sse: {
        onToolStart: (id, tool, inputArgs) => {
          sendSse(res, "tool_start", { id, tool, input: inputArgs });
        },
        onToolDone: (id, tool, result) => {
          sendSse(res, "tool_done", { id, tool, result });
        },
      },
      onTextDelta: (delta) => {
        sendSse(res, "text", { delta });
      },
    });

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
