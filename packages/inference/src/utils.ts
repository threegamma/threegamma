import type Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, ConversationMessage, Tool } from "./types";

// Type guard to check if messages are ConversationMessages
export function isConversationMessages(
  messages: ChatMessage[] | ConversationMessage[],
): messages is ConversationMessage[] {
  return messages.length > 0 && "type" in messages[0];
}

// Convert ConversationMessage to ChatMessage format
export function convertToOpenAIMessages(messages: ConversationMessage[]): ChatMessage[] {
  const result: ChatMessage[] = [];

  for (const msg of messages) {
    switch (msg.type) {
      case "system":
        result.push({ role: "system", content: msg.content, cached: msg.cached });
        break;
      case "user":
        result.push({ role: "user", content: msg.content });
        break;
      case "assistant_only":
        result.push({
          role: "assistant",
          content: msg.content,
          ...(msg.reasoning && { reasoning: msg.reasoning }),
          ...(msg.signature && { signature: msg.signature }),
        });
        break;
      case "assistant_with_tools":
        // Skip transient messages (marked for removal)
        if (msg.transient) {
          break;
        }
        // Add assistant message with tool calls
        result.push({
          role: "assistant",
          content: msg.content,
          ...(msg.reasoning && { reasoning: msg.reasoning }),
          ...(msg.signature && { signature: msg.signature }),
          tool_calls: msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: "function" as const,
            function: {
              name: tc.name,
              arguments: tc.args,
            },
          })),
        });
        // Add all tool result messages
        for (const toolResult of msg.toolResults) {
          result.push({
            role: "tool",
            tool_call_id: toolResult.id,
            content: toolResult.content,
            ...(toolResult.image && { images: [toolResult.image] }),
          });
        }
        break;
    }
  }

  return result;
}

// Convert ChatMessage format to Anthropic format
export function convertToAnthropicMessages(messages: ChatMessage[]): Anthropic.MessageParam[] {
  const result: Anthropic.MessageParam[] = [];

  for (const msg of messages) {
    if (msg.role === "system") {
      // System messages are handled separately in Anthropic
      continue;
    }

    if (msg.role === "user") {
      const content: Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam> = [];
      if (msg.images) {
        for (const img of msg.images) {
          content.push({
            type: "image",
            source: { type: "base64", media_type: img.mediaType, data: img.base64 },
          });
        }
      }
      content.push({ type: "text", text: msg.content });
      result.push({ role: "user", content });
    } else if (msg.role === "assistant") {
      const content: Anthropic.ContentBlockParam[] = [];

      // Add thinking block if reasoning is present
      const hasReasoning = msg.reasoning;
      const signature = msg.signature;

      if (hasReasoning) {
        // Anthropic requires signature when including thinking blocks
        if (signature) {
          content.push({
            type: "thinking",
            thinking: hasReasoning,
            signature,
          } as Anthropic.ThinkingBlockParam);
        } else {
          // If no signature, skip the thinking block (shouldn't happen with extended thinking enabled)
          console.warn("Thinking block without signature - skipping");
        }
      }

      if (msg.content) {
        content.push({
          type: "text",
          text: msg.content,
        } as Anthropic.TextBlockParam);
      }

      if (msg.tool_calls) {
        for (const toolCall of msg.tool_calls) {
          content.push({
            type: "tool_use",
            id: toolCall.id,
            name: toolCall.function.name,
            input: JSON.parse(toolCall.function.arguments),
          } as Anthropic.ToolUseBlockParam);
        }
      }

      result.push({
        role: "assistant",
        content,
      });
    } else if (msg.role === "tool") {
      const toolResultContent: Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam> = [
        { type: "text", text: msg.content },
      ];

      if (msg.images) {
        for (const img of msg.images) {
          toolResultContent.push({
            type: "image",
            source: { type: "base64", media_type: img.mediaType, data: img.base64 },
          });
        }
      }

      result.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: msg.tool_call_id!,
            content: toolResultContent,
          },
        ],
      });
    }
  }

  return result;
}

// Convert tools to Anthropic format
export function convertToAnthropicTools(tools?: Tool[]): Anthropic.Tool[] | undefined {
  if (!tools) return undefined;

  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.parameters as Anthropic.Tool.InputSchema,
  }));
}

// Extract system message blocks with caching support
export function extractSystemBlocks(
  messages: ChatMessage[],
): Anthropic.TextBlockParam[] | undefined {
  const systemMessages = messages.filter((m) => m.role === "system");
  if (systemMessages.length === 0) return undefined;

  return systemMessages.map((m) => ({
    type: "text" as const,
    text: m.content,
    ...(m.cached && { cache_control: { type: "ephemeral" as const } }),
  }));
}
