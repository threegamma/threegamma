import type OpenAI from "openai";
import { openrouter } from "./clients";
import { MODELS } from "./models";
import type { ChatMessage, CompletionParams, CompletionResponse } from "./types";

// OpenAI completion (via OpenRouter)
export async function openaiCompletion(
  params: CompletionParams & { messages: ChatMessage[] },
): Promise<CompletionResponse> {
  const {
    messages,
    model = MODELS.GPT_5_2,
    temperature = 0.3,
    maxTokens = 8192,
    tools,
    tool_choice,
    provider,
    reasoningEffort,
  } = params;

  // Convert our simple tool format to OpenAI format
  const openaiTools = tools?.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));

  // Convert our tool_choice format to OpenAI/OpenRouter format
  const openaiToolChoice = tool_choice
    ? tool_choice.type === "tool" && tool_choice.name
      ? { type: "function" as const, function: { name: tool_choice.name } }
      : tool_choice.type === "any"
        ? ("required" as const)
        : ("auto" as const)
    : undefined;

  // Clean messages for OpenRouter - remove unsupported properties like 'cached'
  const cleanedMessages = messages.map((msg) => {
    const msgWithPossibleCached = msg as typeof msg & { cached?: unknown };
    const { cached: _cached, ...cleanMsg } = msgWithPossibleCached;
    return cleanMsg;
  });

  const response = await openrouter.chat.completions.create({
    model,
    messages: cleanedMessages as OpenAI.ChatCompletionMessageParam[],
    temperature,
    max_tokens: maxTokens,
    ...(openaiTools && { tools: openaiTools }),
    ...(openaiToolChoice && { tool_choice: openaiToolChoice }),
    ...(provider && { provider }),
    ...(reasoningEffort && { reasoning: { effort: reasoningEffort } }),
  } as OpenAI.ChatCompletionCreateParamsNonStreaming);

  const message = response.choices[0]?.message;
  if (!message) {
    throw new Error("No message in response");
  }

  const chatMessage: ChatMessage = {
    role: "assistant",
    content: message.content || "",
  };

  if (message.tool_calls) {
    chatMessage.tool_calls = message.tool_calls.map((tc) => ({
      id: tc.id,
      type: "function" as const,
      function: {
        name: "function" in tc ? tc.function.name : "",
        arguments: "function" in tc ? tc.function.arguments : "{}",
      },
    }));
  }

  return {
    message: chatMessage,
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens || 0,
          completionTokens: response.usage.completion_tokens || 0,
          totalTokens: response.usage.total_tokens || 0,
        }
      : undefined,
  };
}
