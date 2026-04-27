import type { ImagePart, ModelMessage, TextPart, ToolCallPart, ToolResultPart } from "ai";
import type { DBMessage } from "./types";

/**
 * Convert DB messages to AI SDK ModelMessage format.
 *
 * Key mapping:
 * - DB "user"       → AI SDK "user"
 * - DB "system"     → AI SDK "user" (system instructions injected as user messages)
 * - DB "attachment" → AI SDK "user" (invisible context attached to user messages)
 * - DB "assistant" with toolCalls → AI SDK "assistant" (text + tool-call parts) + "tool" (tool-result parts)
 * - DB "assistant" without toolCalls → AI SDK "assistant" (text only)
 */
export function convertMessagesToAISDK(messages: DBMessage[]): ModelMessage[] {
  const result: ModelMessage[] = [];

  for (const msg of messages) {
    if (msg.role === "attachment" || msg.role === "system" || msg.role === "user") {
      if (msg.role === "user" && msg.imageUrls && msg.imageUrls.length > 0) {
        const parts: (TextPart | ImagePart)[] = msg.imageUrls.map((url) => ({
          type: "image" as const,
          image: url,
        }));
        if (msg.content.trim()) {
          parts.push({ type: "text", text: msg.content });
        }
        result.push({ role: "user", content: parts });
      } else {
        result.push({ role: "user", content: msg.content });
      }
    } else if (msg.role === "assistant") {
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        const parts: (TextPart | ToolCallPart)[] = [];

        if (msg.content.trim()) {
          parts.push({ type: "text", text: msg.content });
        }

        for (const tc of msg.toolCalls) {
          parts.push({
            type: "tool-call",
            toolCallId: tc.id,
            toolName: tc.name,
            input: tc.input,
          });
        }

        result.push({ role: "assistant", content: parts });

        if (msg.toolResults && msg.toolResults.length > 0) {
          const toolResultParts: ToolResultPart[] = msg.toolResults.map((tr) => ({
            type: "tool-result" as const,
            toolCallId: tr.id,
            toolName: msg.toolCalls?.find((tc) => tc.id === tr.id)?.name ?? "unknown",
            output: { type: "text" as const, value: tr.content },
          }));
          result.push({ role: "tool", content: toolResultParts });
        }
      } else {
        if (msg.content.trim()) {
          result.push({ role: "assistant", content: msg.content });
        }
      }
    }
  }

  return result;
}
