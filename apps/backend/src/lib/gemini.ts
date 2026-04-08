import {
  FunctionCallingMode,
  GoogleGenerativeAI,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse,
  type GenerativeModel,
} from "@google/generative-ai";

const DEFAULT_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";

function getApiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? "";
}

export function getGeminiModel(options?: {
  model?: string;
  systemInstruction?: string;
  tools?: FunctionDeclaration[];
  toolMode?: FunctionCallingMode;
}): GenerativeModel {
  const key = getApiKey();
  if (!key) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  const genAI = new GoogleGenerativeAI(key);
  const hasTools = !!options?.tools?.length;
  const toolMode = options?.toolMode ?? FunctionCallingMode.AUTO;
  return genAI.getGenerativeModel({
    model: options?.model ?? DEFAULT_MODEL,
    systemInstruction: options?.systemInstruction,
    tools: hasTools ? [{ functionDeclarations: options!.tools! }] : undefined,
    toolConfig: hasTools
      ? { functionCallingConfig: { mode: toolMode } }
      : undefined,
  });
}

/** One-shot text generation (no tools). */
export async function generateGeminiText(input: {
  system?: string;
  user: string;
  model?: string;
  maxOutputTokens?: number;
}): Promise<string> {
  const m = getGeminiModel({
    model: input.model ?? DEFAULT_MODEL,
    systemInstruction: input.system,
  });
  const result = await m.generateContent({
    contents: [{ role: "user", parts: [{ text: input.user }] }],
    generationConfig: {
      maxOutputTokens: input.maxOutputTokens ?? 2048,
    },
  });
  return extractTextFromResult(result.response as GenerateContentResponse);
}

export type GeminiToolLoopCallbacks = {
  onToolStart: (id: string, name: string, args: unknown) => void;
  onToolDone: (id: string, name: string, result: unknown) => void;
};

function extractTextFromResult(response: GenerateContentResponse): string {
  try {
    const textFn = (response as unknown as { text?: () => string }).text;
    if (typeof textFn === "function") {
      return textFn()?.trim() ?? "";
    }
  } catch {
    /* fall through */
  }
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p): p is { text: string } => typeof (p as { text?: string }).text === "string")
    .map((p) => p.text)
    .join("")
    .trim();
}

type ParsedFunctionCall = { name: string; args: Record<string, unknown> };

function extractFunctionCalls(response: GenerateContentResponse): ParsedFunctionCall[] | undefined {
  const fromSdk =
    typeof (response as unknown as { functionCalls?: () => ParsedFunctionCall[] }).functionCalls === "function"
      ? (response as unknown as { functionCalls: () => ParsedFunctionCall[] }).functionCalls()
      : undefined;
  if (fromSdk?.length) return fromSdk;

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const calls: ParsedFunctionCall[] = [];
  for (const p of parts) {
    const fc = (p as { functionCall?: { name?: string; args?: Record<string, unknown> } }).functionCall;
    if (fc?.name) {
      calls.push({ name: fc.name, args: fc.args ?? {} });
    }
  }
  return calls.length ? calls : undefined;
}

function asStructPayload(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return { value: value as string | number | boolean | null };
}

/**
 * Multi-turn agent loop with function calling (replaces Anthropic tool loop).
 */
export async function runGeminiToolLoop(input: {
  systemPrompt: string;
  history: Content[];
  userMessage: string;
  tools: FunctionDeclaration[];
  executeTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  maxRounds?: number;
  sse: GeminiToolLoopCallbacks;
  onTextDelta: (delta: string) => void;
}): Promise<string> {
  const maxRounds = input.maxRounds ?? 5;
  const contents: Content[] = [
    ...input.history,
    { role: "user", parts: [{ text: input.userMessage }] },
  ];

  let finalText = "";

  for (let round = 0; round < maxRounds; round++) {
    const model = getGeminiModel({
      systemInstruction: input.systemPrompt,
      tools: input.tools,
      toolMode: FunctionCallingMode.AUTO,
    });

    const result = await model.generateContent({
      contents,
      generationConfig: { maxOutputTokens: 1024 },
    });

    const response = result.response;
    const candidate = response.candidates?.[0];
    const modelContent = candidate?.content;
    if (!modelContent) {
      finalText = extractTextFromResult(response);
      break;
    }

    const calls = extractFunctionCalls(response);
    if (!calls?.length) {
      const text = extractTextFromResult(response);
      finalText = text;
      for (const word of text.split(/\s+/)) {
        if (!word) continue;
        input.onTextDelta(`${word} `);
      }
      break;
    }

    const callIds = calls.map((_, i) => `call_${round}_${i}`);
    calls.forEach((fc, i) => {
      input.sse.onToolStart(callIds[i]!, fc.name, fc.args);
    });

    const results = await Promise.all(
      calls.map((fc) => input.executeTool(fc.name, fc.args)),
    );

    calls.forEach((fc, i) => {
      input.sse.onToolDone(callIds[i]!, fc.name, results[i]);
    });

    contents.push(modelContent);

    contents.push({
      role: "user",
      parts: calls.map((fc, i) => ({
        functionResponse: {
          name: fc.name,
          response: asStructPayload(results[i]),
        },
      })),
    });
  }

  if (!finalText) {
    const model = getGeminiModel({
      systemInstruction: input.systemPrompt,
      tools: undefined,
    });
    const forced = await model.generateContent({
      contents,
      generationConfig: { maxOutputTokens: 1024 },
    });
    finalText = extractTextFromResult(forced.response);
    for (const word of finalText.split(/\s+/)) {
      if (!word) continue;
      input.onTextDelta(`${word} `);
    }
  }

  return finalText;
}
