import { z } from "zod";
import { QUESTIONS_DATA_SCHEMA } from "./events";
import { RULEBOOK_ENTRY_POINT_SCHEMA } from "./rulebooks";

export const START_CONVERSATION_RESPONSE_SCHEMA = z.object({
  conversationId: z.number(),
  messageId: z.number(),
  sessionPublicId: z.string().optional(),
  modelKey: z.string().optional(),
  effort: z.string().optional(),
  disableThinking: z.boolean().optional(),
  // Optional fields for remix modification flow
  flowType: z.enum(["rulebook", "modification"]).optional(),
  gameId: z.number().optional(),
  jobId: z.number().optional(),
  gameSlug: z.string().optional(),
});

export const START_WITH_RULEBOOK_INPUT_SCHEMA = z.object({
  rulebookContent: z.string(),
});

export const SEND_MESSAGE_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
  message: z.string(),
});

export const GET_CONVERSATION_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
});

export const CONVERSATION_METADATA_SCHEMA = z.object({
  entryPoint: RULEBOOK_ENTRY_POINT_SCHEMA.optional(),
  baseRulebookId: z.number().optional(),
  baseRulebookName: z.string().optional(),
  remixSuggestion: z.string().optional(),
  ruleChanges: z.string().optional(),
  isComplete: z.boolean().optional(),
});

export const LOOM_SESSION_METADATA_SCHEMA = z.object({
  devMode: z.boolean().optional(),
  sandboxId: z.string().optional(),
});

export type LoomSessionMetadata = z.infer<typeof LOOM_SESSION_METADATA_SCHEMA>;

const TOOL_CALL_SCHEMA = z.object({
  id: z.string(),
  name: z.string(),
  input: z.record(z.string(), z.unknown()),
});

const TOOL_RESULT_SCHEMA = z.object({
  id: z.string(),
  content: z.string(),
  image: z
    .object({
      base64: z.string(),
      mediaType: z.string(),
    })
    .optional(),
});

const USAGE_SCHEMA = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  totalTokens: z.number(),
  promptCachedTokens: z.number().optional(),
  promptCacheCreationTokens: z.number().optional(),
  modelKey: z.string().optional(),
});

const TOOL_USAGE_SCHEMA = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  totalTokens: z.number(),
  modelKey: z.string().optional(),
});

export const LOOM_MESSAGE_IMAGE_SCHEMA = z.object({
  url: z.string(),
  mimeType: z.string(),
});

export type LoomMessageImage = z.infer<typeof LOOM_MESSAGE_IMAGE_SCHEMA>;

export const LOOM_MESSAGE_METADATA_SCHEMA = z.object({
  toolCalls: z.array(TOOL_CALL_SCHEMA).optional(),
  toolResults: z.array(TOOL_RESULT_SCHEMA).optional(),
  thinking: z.string().optional(),
  thinkingSignature: z.string().optional(),
  usage: USAGE_SCHEMA.optional(),
  toolUsage: z.array(TOOL_USAGE_SCHEMA).optional(),
  attachedElementLabel: z.string().nullish(),
  questionsData: QUESTIONS_DATA_SCHEMA.nullish(),
  images: z.array(LOOM_MESSAGE_IMAGE_SCHEMA).optional(),
});

export type LoomMessageMetadata = z.infer<typeof LOOM_MESSAGE_METADATA_SCHEMA>;

export const LOOM_ATTACHMENT_SCHEMA = z.object({
  context: z.string(),
  label: z.string(),
});

export type LoomAttachment = z.infer<typeof LOOM_ATTACHMENT_SCHEMA>;

export const SEND_LOOM_MESSAGE_INPUT_SCHEMA = z.object({
  sessionId: z.string(),
  content: z.string(),
  modelKey: z.string().optional(),
  effort: z.string().optional(),
  disableThinking: z.boolean().optional(),
  role: z.enum(["user", "system"]).optional(),
  attachment: LOOM_ATTACHMENT_SCHEMA.optional(),
  metadata: LOOM_MESSAGE_METADATA_SCHEMA.pick({ questionsData: true }).optional(),
  images: z.array(LOOM_MESSAGE_IMAGE_SCHEMA).optional(),
});

export type SendLoomMessageInput = z.infer<typeof SEND_LOOM_MESSAGE_INPUT_SCHEMA>;

export const START_REMIX_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  theme: z.string().optional(),
  ruleChanges: z.string().optional(),
  modelKey: z.string().optional(),
  effort: z.string().optional(),
});

export type StartRemixInput = z.infer<typeof START_REMIX_INPUT_SCHEMA>;
export type StartConversationResponse = z.infer<typeof START_CONVERSATION_RESPONSE_SCHEMA>;
export type StartWithRulebookInput = z.infer<typeof START_WITH_RULEBOOK_INPUT_SCHEMA>;
export type SendMessageInput = z.infer<typeof SEND_MESSAGE_INPUT_SCHEMA>;
export type GetConversationInput = z.infer<typeof GET_CONVERSATION_INPUT_SCHEMA>;
export type ConversationMetadata = z.infer<typeof CONVERSATION_METADATA_SCHEMA>;

export const GET_CONVERSATION_RESPONSE_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number().nullable(),
  rulebookContent: z.string().nullable(),
  status: z.string(),
  metadata: CONVERSATION_METADATA_SCHEMA.nullish(),
  messages: z.array(
    z.object({
      id: z.number(),
      role: z.string(),
      content: z.string(),
      metadata: z.unknown().nullable(),
      createdAt: z.date(),
    }),
  ),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type GetConversationResponse = z.infer<typeof GET_CONVERSATION_RESPONSE_SCHEMA>;

export const MESSAGE_METADATA_SCHEMA = z.object({
  question: z.string().optional(),
  options: z.array(z.string()).optional(),
  questionType: z.enum(["followup"]).optional(),
});

export type MessageMetadata = z.infer<typeof MESSAGE_METADATA_SCHEMA>;

export const MESSAGE_RESPONSE_SCHEMA = z.object({
  id: z.number(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  metadata: MESSAGE_METADATA_SCHEMA.nullish(),
  createdAt: z.string(),
});

export type MessageResponse = z.infer<typeof MESSAGE_RESPONSE_SCHEMA>;
