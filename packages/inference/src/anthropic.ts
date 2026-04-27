import { anthropic } from "./clients";
import { MODELS } from "./models";
import { getRequestOptions } from "./request-options";
import { buildAnthropicThinkingParams } from "./thinking";
import type { ChatMessage, CompletionParams, CompletionResponse } from "./types";
import { resolveThinkingConfig } from "./types";
import { convertToAnthropicMessages, convertToAnthropicTools, extractSystemBlocks } from "./utils";

const DEFAULT_MAX_TOKENS = 16000;

// Anthropic completion
export async function anthropicCompletion(
  params: CompletionParams & { messages: ChatMessage[] },
): Promise<CompletionResponse> {
  const {
    messages,
    model = MODELS.CLAUDE_4_5_SONNET,
    temperature = 0.3,
    maxTokens = DEFAULT_MAX_TOKENS,
    tools,
    tool_choice,
    thinking,
    contextManagement,
  } = params;

  const systemBlocks = extractSystemBlocks(messages);
  const anthropicMessages = convertToAnthropicMessages(messages);
  const anthropicTools = convertToAnthropicTools(tools);

  const thinkingConfig = resolveThinkingConfig(thinking);
  const thinkingParams = buildAnthropicThinkingParams(model, thinkingConfig, maxTokens);

  const response = await anthropic.messages.create(
    {
      model,
      messages: anthropicMessages,
      ...(systemBlocks && { system: systemBlocks }),
      temperature: thinkingConfig ? 1 : temperature,
      max_tokens: thinkingParams.maxTokens,
      ...(anthropicTools && { tools: anthropicTools }),
      ...(tool_choice && {
        tool_choice:
          tool_choice.type === "tool" && tool_choice.name
            ? { type: "tool" as const, name: tool_choice.name }
            : { type: tool_choice.type as "auto" | "any" },
      }),
      ...thinkingParams.apiParams,
      ...(contextManagement && {
        context_management: contextManagement,
      }),
    },
    getRequestOptions(model, { contextManagement: !!contextManagement }),
  );

  // Convert response back to ChatMessage format
  const message: ChatMessage = {
    role: "assistant",
    content: "",
  };

  const toolCalls: ChatMessage["tool_calls"] = [];
  let reasoning: string | undefined;
  let signature: string | undefined;

  for (const block of response.content) {
    if (block.type === "text") {
      message.content = block.text;
    } else if (block.type === "tool_use") {
      toolCalls.push({
        id: block.id,
        type: "function",
        function: {
          name: block.name,
          arguments: JSON.stringify(block.input),
        },
      });
    } else if (block.type === "thinking") {
      reasoning = block.thinking;
      signature = block.signature;
    }
  }

  if (toolCalls.length > 0) message.tool_calls = toolCalls;

  // Include thinking blocks for conversation history preservation
  if (reasoning) message.reasoning = reasoning;
  if (signature) message.signature = signature;

  return {
    message,
    usage: response.usage
      ? {
          promptTokens: response.usage.input_tokens || 0,
          completionTokens: response.usage.output_tokens || 0,
          totalTokens: response.usage.input_tokens + response.usage.output_tokens,
          promptCachedTokens: response.usage.cache_read_input_tokens || 0,
          promptCacheCreationTokens: response.usage.cache_creation_input_tokens || 0,
        }
      : undefined,
  };
}
