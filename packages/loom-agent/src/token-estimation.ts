import type { ModelMessage, SystemModelMessage } from "ai";

const CHARS_PER_TOKEN = 4;
const TOOL_DEFINITION_OVERHEAD_TOKENS = 7000;

function contentCharLength(content: unknown): number {
  if (typeof content === "string") return content.length;
  return JSON.stringify(content).length;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

export function estimateMessageTokens(message: ModelMessage): number {
  return Math.ceil(contentCharLength(message.content) / CHARS_PER_TOKEN);
}

export function estimateContextTokens(
  system: SystemModelMessage[],
  messages: ModelMessage[],
  toolTokenOverhead = TOOL_DEFINITION_OVERHEAD_TOKENS,
): number {
  let chars = 0;
  for (const msg of system) {
    chars += contentCharLength(msg.content);
  }
  for (const msg of messages) {
    chars += contentCharLength(msg.content);
  }
  return Math.ceil(chars / CHARS_PER_TOKEN) + toolTokenOverhead;
}

/**
 * Keep the first message (original user intent) and as many recent messages
 * as fit within the token budget, dropping the oldest middle messages.
 */
export function truncateToTokenBudget(messages: ModelMessage[], maxTokens: number): ModelMessage[] {
  if (messages.length <= 2) return messages;

  const totalTokens = messages.reduce((sum, m) => sum + estimateMessageTokens(m), 0);
  if (totalTokens <= maxTokens) return messages;

  const firstMsg = messages[0];
  const firstMsgTokens = estimateMessageTokens(firstMsg);
  const remainingBudget = maxTokens - firstMsgTokens;

  if (remainingBudget <= 0) return [firstMsg];

  const kept: ModelMessage[] = [];
  let usedTokens = 0;

  for (let i = messages.length - 1; i >= 1; i--) {
    const msgTokens = estimateMessageTokens(messages[i]);
    if (usedTokens + msgTokens > remainingBudget) break;
    kept.unshift(messages[i]);
    usedTokens += msgTokens;
  }

  // Drop orphaned tool messages at the truncation boundary
  while (kept.length > 0 && kept[0].role === "tool") {
    kept.shift();
  }

  return [firstMsg, ...kept];
}
