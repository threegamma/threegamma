import { gemini as getGeminiClient } from "./clients";
import { MODELS } from "./models";
import type { ChatMessage, CompletionParams, CompletionResponse } from "./types";

interface GeminiContent {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

/**
 * Convert chat messages to Gemini content format
 */
function convertToGeminiContents(messages: ChatMessage[]): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const msg of messages) {
    // Skip system messages - they're handled separately
    if (msg.role === "system") continue;

    const role = msg.role === "assistant" ? "model" : "user";
    const text = typeof msg.content === "string" ? msg.content : "";

    // Skip empty messages
    if (!text) continue;

    contents.push({
      role,
      parts: [{ text }],
    });
  }

  return contents;
}

/**
 * Extract system instruction from messages
 */
function extractSystemInstruction(messages: ChatMessage[]): string | undefined {
  const systemMessages = messages.filter((m) => m.role === "system");
  if (systemMessages.length === 0) return undefined;

  return systemMessages
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Gemini text completion
 *
 * Uses Google's Gemini models for text generation.
 * Supports basic completion without tool calling.
 * Supports structured output via responseSchema parameter.
 */
export async function geminiCompletion(
  params: CompletionParams & { messages: ChatMessage[] },
): Promise<CompletionResponse> {
  const {
    messages,
    model = MODELS.GEMINI_3_FLASH,
    temperature = 0.7,
    maxTokens = 8192,
    responseSchema,
  } = params;

  const client = getGeminiClient();
  const contents = convertToGeminiContents(messages);
  const systemInstruction = extractSystemInstruction(messages);

  const response = await client.models.generateContent({
    model,
    contents,
    config: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(systemInstruction && { systemInstruction }),
      // Structured output support - when responseSchema is provided, force JSON output
      ...(responseSchema && {
        responseMimeType: "application/json",
        responseSchema,
      }),
    },
  });

  const candidates = response.candidates;
  if (!candidates || candidates.length === 0) {
    throw new Error("No candidates in Gemini response");
  }

  const candidate = candidates[0];
  const finishReason = candidate.finishReason;

  const parts = candidate.content?.parts;
  if (!parts || parts.length === 0) {
    throw new Error(`No parts in Gemini response (finishReason: ${finishReason})`);
  }

  let content = "";
  for (const part of parts) {
    if ("text" in part && part.text) {
      content += part.text;
    }
  }

  if (finishReason && finishReason !== "STOP") {
    throw new Error(
      `Gemini response truncated (finishReason: ${finishReason}, got ${content.length} chars)`,
    );
  }

  const message: ChatMessage = {
    role: "assistant",
    content,
  };

  // Extract usage if available
  const usageMetadata = response.usageMetadata;

  return {
    message,
    usage: usageMetadata
      ? {
          promptTokens: usageMetadata.promptTokenCount || 0,
          completionTokens: usageMetadata.candidatesTokenCount || 0,
          totalTokens: usageMetadata.totalTokenCount || 0,
        }
      : undefined,
  };
}
