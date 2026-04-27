import type { Kysely } from "kysely";
import { createConversationPublicId } from "../conversationPublicId";
import type { Database } from "../database";
import type { Json } from "../types";

/** Error state stored in conversation metadata for retry functionality */
export interface ConversationLastError {
  message: string;
  lastUserMessageId: number;
  recoverable: boolean;
  timestamp: string;
}

/** Metadata stored on conversations for agent sessions */
export interface ConversationMetadata {
  modelKey?: string;
  effort?: string;
  disableThinking?: boolean;
  devMode?: boolean;
  agentType?: string;
  lastError?: ConversationLastError;
  agentStatus?: "processing" | "idle";
  agentStatusUpdatedAt?: string;
  agentProcessingMessageId?: number;
}

/** Result of getSessionStatus - parsed metadata with staleness detection */
export interface ConversationSessionStatus {
  modelKey: string;
  effort: string;
  disableThinking: boolean;
  devMode: boolean;
  lastError: ConversationLastError | null;
  isProcessing: boolean;
}

/** Message info needed for incomplete turn detection */
interface MessageInfo {
  id: number;
  role: string;
  metadata?: Json | null;
}

/** Threshold for considering agent status as stale (120 seconds) */
const STALE_THRESHOLD_MS = 120 * 1000;

export class ConversationRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(
    data: {
      gameId?: number;
      content?: string;
      status?: string;
      type?: "builder" | "rulebook" | "general" | "support" | "feedback" | "modifier";
      metadata?: Record<string, unknown>;
    } = {},
  ) {
    // For backward compatibility, map rulebookContent if it's a rulebook type
    const content =
      data.type === "rulebook"
        ? data.content || "## Rulebook\n\nGame rules will appear here as we define your game..."
        : data.content || "";

    return await this.database
      .insertInto("conversations")
      .values({
        gameId: data.gameId || null,
        content: content,
        publicId: createConversationPublicId(),
        status: data.status || "active",
        type: data.type || "general", // Default to general, not rulebook
        metadata: (data.metadata as Json) || null,
      })
      .returning([
        "id",
        "publicId",
        "gameId",
        "content",
        "status",
        "type",
        "metadata",
        "createdAt",
        "updatedAt",
      ])
      .executeTakeFirstOrThrow();
  }

  async findById(id: number) {
    return await this.database
      .selectFrom("conversations")
      .where("id", "=", id)
      .selectAll()
      .executeTakeFirst();
  }

  async findByPublicId(publicId: string) {
    return await this.database
      .selectFrom("conversations")
      .where("publicId", "=", publicId)
      .selectAll()
      .executeTakeFirst();
  }

  async findByIdOrThrow(id: number) {
    const conversation = await this.findById(id);
    if (!conversation) {
      throw new Error(`Conversation not found: ${id}`);
    }
    return conversation;
  }

  async updateContent(id: number, content: string) {
    return await this.database
      .updateTable("conversations")
      .set({
        content: content,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "content", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  async updateStatus(id: number, status: string) {
    return await this.database
      .updateTable("conversations")
      .set({
        status,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "status", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  async updateSandboxId(id: number, sandboxId: string) {
    return await this.database
      .updateTable("conversations")
      .set({
        sandboxId,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .executeTakeFirstOrThrow();
  }

  async updateMetadata(id: number, metadata: Record<string, unknown>) {
    return await this.database
      .updateTable("conversations")
      .set({
        metadata: metadata as Json,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "metadata", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  async linkToGame(id: number, gameId: number) {
    return await this.database
      .updateTable("conversations")
      .set({
        gameId,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "gameId", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  async getContent(id: number) {
    const conversation = await this.database
      .selectFrom("conversations")
      .select("content")
      .where("id", "=", id)
      .executeTakeFirst();

    return conversation?.content || "";
  }

  async findByGameId(gameId: number) {
    return await this.database
      .selectFrom("conversations")
      .where("gameId", "=", gameId)
      .selectAll()
      .executeTakeFirst();
  }

  async findByGameIdAndType(
    gameId: number,
    type: "rulebook" | "general" | "support" | "feedback" | "builder" | "modifier",
  ) {
    return await this.database
      .selectFrom("conversations")
      .where("gameId", "=", gameId)
      .where("type", "=", type)
      .selectAll()
      .executeTakeFirst();
  }

  async findOrCreateBuilderConversation(gameId: number) {
    const existing = await this.findByGameIdAndType(gameId, "builder");
    if (existing) {
      return existing;
    }

    return await this.create({
      gameId,
      type: "builder",
      content: "",
      status: "active",
      metadata: {},
    });
  }

  /**
   * Set error state on a conversation (for retry functionality)
   */
  async setLastError(
    id: number,
    error: { message: string; lastUserMessageId: number; recoverable: boolean },
  ) {
    const conversation = await this.findById(id);
    const existingMeta = (conversation?.metadata as Record<string, unknown>) || {};

    return await this.database
      .updateTable("conversations")
      .set({
        metadata: {
          ...existingMeta,
          lastError: {
            timestamp: new Date().toISOString(),
            message: error.message,
            lastUserMessageId: error.lastUserMessageId,
            recoverable: error.recoverable,
          },
        } as Json,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "metadata", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  /**
   * Clear error state on a conversation
   */
  async clearLastError(id: number) {
    const conversation = await this.findById(id);
    const existingMeta = (conversation?.metadata as Record<string, unknown>) || {};

    const { lastError: _, ...metaWithoutError } = existingMeta;

    return await this.database
      .updateTable("conversations")
      .set({
        metadata: metaWithoutError as Json,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "metadata", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  /**
   * Set agent processing status (for detecting stalled/interrupted work)
   */
  async setAgentStatus(id: number, status: "processing" | "idle", messageId?: number) {
    const conversation = await this.findById(id);
    const existingMeta = (conversation?.metadata as Record<string, unknown>) || {};

    return await this.database
      .updateTable("conversations")
      .set({
        metadata: {
          ...existingMeta,
          agentStatus: status,
          agentStatusUpdatedAt: new Date().toISOString(),
          agentProcessingMessageId: status === "processing" ? messageId : undefined,
        } as Json,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .returning(["id", "metadata", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  /**
   * Get session status from conversation metadata.
   * Handles staleness detection for interrupted agent work.
   * Pass messages to enable fallback detection for older conversations without status tracking.
   */
  getSessionStatus(
    conversation: { metadata: Json | null },
    messages?: MessageInfo[],
  ): ConversationSessionStatus {
    const metadata = conversation.metadata as ConversationMetadata | null;
    // Fallback for sessions created before modelKey was persisted at session creation time.
    const modelKey = metadata?.modelKey || "CLAUDE_4_5_OPUS";
    const effort = metadata?.effort || "low";
    const disableThinking = metadata?.disableThinking || false;
    const devMode = metadata?.devMode || false;
    let lastError = metadata?.lastError || null;

    const agentStatus = metadata?.agentStatus;
    const agentStatusUpdatedAt = metadata?.agentStatusUpdatedAt;
    const agentProcessingMessageId = metadata?.agentProcessingMessageId;

    // Check for stale processing state (agent was interrupted)
    if (!lastError && agentStatus === "processing" && agentStatusUpdatedAt) {
      const statusAge = Date.now() - new Date(agentStatusUpdatedAt).getTime();
      if (statusAge > STALE_THRESHOLD_MS) {
        // Fall back to last user message if agentProcessingMessageId is missing
        const referenceMessageId =
          agentProcessingMessageId ?? messages?.filter((m) => m.role === "user").at(-1)?.id;
        if (referenceMessageId) {
          // Only show retry if there's no complete assistant response after the user message
          const hasCompleteResponse = messages?.some((m) => {
            const meta = m.metadata as { complete?: boolean } | null;
            return m.role === "assistant" && m.id > referenceMessageId && meta?.complete;
          });
          if (!hasCompleteResponse) {
            lastError = {
              message: "The previous response was interrupted. Click retry to continue.",
              lastUserMessageId: referenceMessageId,
              recoverable: true,
              timestamp: new Date().toISOString(),
            };
          }
        }
      }
    }

    // Determine if agent is actively processing (not stale)
    let isProcessing = false;
    if (agentStatus === "processing" && agentStatusUpdatedAt) {
      const statusAge = Date.now() - new Date(agentStatusUpdatedAt).getTime();
      isProcessing = statusAge <= STALE_THRESHOLD_MS;
    }

    return { modelKey, effort, disableThinking, devMode, lastError, isProcessing };
  }
}
