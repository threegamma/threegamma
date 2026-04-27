import type { ModelMessage } from "ai";

/**
 * Collapse runs of consecutive assistant messages into just the last one - the turn summary.
 * Primarily used to clean past mid-turn narration.
 */
export function collapseAssistantNarration(messages: ModelMessage[]): ModelMessage[] {
  const result: ModelMessage[] = [];
  for (let i = 0; i < messages.length; i++) {
    if (
      messages[i].role === "assistant" &&
      i + 1 < messages.length &&
      messages[i + 1].role === "assistant"
    ) {
      continue;
    }
    result.push(messages[i]);
  }
  return result;
}
