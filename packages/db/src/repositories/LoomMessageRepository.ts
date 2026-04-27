import { type Kysely, sql } from "kysely";
import type { Database } from "../database";
import type { Json, LoomMessageRole } from "../types";

/**
 * Token usage summary for rate limiting
 */
export interface TokenUsageSummary {
  totalTokens: number;
  inputTokens: number;
}

/**
 * Loom message as stored in the database
 */
export interface LoomMessage {
  id: number;
  sessionId: number;
  role: LoomMessageRole;
  content: string;
  toolName: string | null;
  toolInput: Json | null;
  toolOutput: Json | null;
  userMessage: string | null;
  metadata: Json | null;
  createdAt: Date;
}

/**
 * Data for creating a loom message
 */
export interface CreateLoomMessageData {
  sessionId: number;
  role: LoomMessageRole;
  content: string;
  toolName?: string | null;
  toolInput?: Record<string, unknown> | null;
  toolOutput?: Record<string, unknown> | string | null;
  userMessage?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Repository for loom_messages table.
 * Stores conversation messages for loom agent sessions.
 */
export class LoomMessageRepository {
  constructor(private database: Kysely<Database>) {}

  /**
   * Create a new message
   */
  async create(data: CreateLoomMessageData): Promise<LoomMessage> {
    const row = await this.database
      .insertInto("loomMessages")
      .values({
        sessionId: data.sessionId,
        role: data.role,
        content: data.content,
        toolName: data.toolName ?? null,
        toolInput: data.toolInput ? (data.toolInput as Json) : null,
        toolOutput: data.toolOutput ? (data.toolOutput as Json) : null,
        userMessage: data.userMessage ?? null,
        metadata: data.metadata ? (data.metadata as Json) : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toMessage(row);
  }

  /**
   * Create a tool call message
   */
  async createToolCall(data: {
    sessionId: number;
    toolName: string;
    toolInput: Record<string, unknown>;
    userMessage?: string;
    internal?: boolean;
    streamingStartedAt?: string;
  }): Promise<LoomMessage> {
    const metadata: Record<string, unknown> = {};
    if (data.internal) metadata.internal = true;
    if (data.streamingStartedAt) metadata.toolStreamingStartedAt = data.streamingStartedAt;

    return this.create({
      sessionId: data.sessionId,
      role: "tool",
      content: "",
      toolName: data.toolName,
      toolInput: data.toolInput,
      userMessage: data.userMessage,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    });
  }

  /**
   * Get a message by ID
   */
  async findById(id: number): Promise<LoomMessage | null> {
    const row = await this.database
      .selectFrom("loomMessages")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return row ? this.toMessage(row) : null;
  }

  /**
   * Get all messages for a session, ordered by creation time
   * @param options.excludeInternal - Filter out messages with metadata.internal = true
   * @param options.excludeTools - Filter out tool messages (role = 'tool')
   */
  async findBySessionId(
    sessionId: number,
    options?: { excludeInternal?: boolean; excludeTools?: boolean },
  ): Promise<LoomMessage[]> {
    let query = this.database
      .selectFrom("loomMessages")
      .selectAll()
      .where("sessionId", "=", sessionId);

    if (options?.excludeInternal) {
      query = query.where(sql<boolean>`(metadata->>'internal')::boolean IS NOT TRUE`);
    }

    if (options?.excludeTools) {
      query = query.where("role", "!=", "tool");
    }

    const rows = await query.orderBy("id", "asc").execute();

    return rows.map((r) => this.toMessage(r));
  }

  /**
   * Get messages by role
   */
  async findByRole(sessionId: number, role: LoomMessageRole): Promise<LoomMessage[]> {
    const rows = await this.database
      .selectFrom("loomMessages")
      .selectAll()
      .where("sessionId", "=", sessionId)
      .where("role", "=", role)
      .orderBy("id", "asc")
      .execute();

    return rows.map((r) => this.toMessage(r));
  }

  /**
   * Get the latest N messages for a session
   */
  async findLatest(sessionId: number, limit = 10): Promise<LoomMessage[]> {
    const rows = await this.database
      .selectFrom("loomMessages")
      .selectAll()
      .where("sessionId", "=", sessionId)
      .orderBy("id", "desc")
      .limit(limit)
      .execute();

    return rows.reverse().map((r) => this.toMessage(r));
  }

  /**
   * Update metadata for a message
   */
  async updateMetadata(id: number, metadata: Record<string, unknown>): Promise<void> {
    await this.database
      .updateTable("loomMessages")
      .set({ metadata: metadata as Json })
      .where("id", "=", id)
      .execute();
  }

  /**
   * Delete all messages for a session
   */
  async deleteBySessionId(sessionId: number): Promise<number> {
    const result = await this.database
      .deleteFrom("loomMessages")
      .where("sessionId", "=", sessionId)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0n);
  }

  /**
   * Get the last user message for a session (for retry functionality)
   */
  async findLastUserMessage(sessionId: number): Promise<LoomMessage | null> {
    const row = await this.database
      .selectFrom("loomMessages")
      .selectAll()
      .where("sessionId", "=", sessionId)
      .where("role", "=", "user")
      .orderBy("id", "desc")
      .limit(1)
      .executeTakeFirst();

    return row ? this.toMessage(row) : null;
  }

  /**
   * Delete messages created after a specific message ID (for retry cleanup)
   */
  async deleteMessagesAfter(sessionId: number, messageId: number): Promise<number> {
    const result = await this.database
      .deleteFrom("loomMessages")
      .where("sessionId", "=", sessionId)
      .where("id", ">", messageId)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0n);
  }

  /**
   * Update tool output for a message (called when tool execution completes).
   * Also stores toolCompletedAt in metadata for duration calculation.
   */
  async updateToolOutput(id: number, toolOutput: Record<string, unknown> | string): Promise<void> {
    const existing = await this.database
      .selectFrom("loomMessages")
      .select("metadata")
      .where("id", "=", id)
      .executeTakeFirst();

    const existingMeta = (existing?.metadata as Record<string, unknown>) || {};
    const updatedMeta = { ...existingMeta, toolCompletedAt: new Date().toISOString() };

    await this.database
      .updateTable("loomMessages")
      .set({
        toolOutput: toolOutput as Json,
        metadata: updatedMeta as Json,
      })
      .where("id", "=", id)
      .execute();
  }

  /**
   * Get total token usage for a session since a given date
   */
  async getSessionTokenUsage(sessionId: number, since: Date): Promise<TokenUsageSummary> {
    const result = await this.database
      .selectFrom("loomMessages")
      .select([
        sql<number>`COALESCE(SUM((metadata->'usage'->>'totalTokens')::int), 0)`.as("totalTokens"),
        sql<number>`COALESCE(SUM((metadata->'usage'->>'promptTokens')::int), 0)`.as("inputTokens"),
      ])
      .where("sessionId", "=", sessionId)
      .where("createdAt", ">=", since)
      .where("metadata", "is not", null)
      .executeTakeFirst();

    return {
      totalTokens: Number(result?.totalTokens ?? 0),
      inputTokens: Number(result?.inputTokens ?? 0),
    };
  }

  /**
   * Get total token usage for a user across all sessions since a given date
   */
  async getUserTokenUsage(userId: string, since: Date): Promise<TokenUsageSummary> {
    const result = await this.database
      .selectFrom("loomMessages as m")
      .innerJoin("conversations as c", "m.sessionId", "c.id")
      .select([
        sql<number>`COALESCE(SUM((m.metadata->'usage'->>'totalTokens')::int), 0)`.as("totalTokens"),
        sql<number>`COALESCE(SUM((m.metadata->'usage'->>'promptTokens')::int), 0)`.as(
          "inputTokens",
        ),
      ])
      .where(sql`c.metadata->>'userId'`, "=", userId)
      .where("m.createdAt", ">=", since)
      .where("m.metadata", "is not", null)
      .executeTakeFirst();

    return {
      totalTokens: Number(result?.totalTokens ?? 0),
      inputTokens: Number(result?.inputTokens ?? 0),
    };
  }

  private toMessage(row: {
    id: number;
    sessionId: number;
    role: LoomMessageRole;
    content: string;
    toolName: string | null;
    toolInput: Json | null;
    toolOutput: Json | null;
    userMessage: string | null;
    metadata: Json | null;
    createdAt: Date;
  }): LoomMessage {
    return {
      id: row.id,
      sessionId: row.sessionId,
      role: row.role,
      content: row.content,
      toolName: row.toolName,
      toolInput: row.toolInput,
      toolOutput: row.toolOutput,
      userMessage: row.userMessage,
      metadata: row.metadata,
      createdAt: row.createdAt,
    };
  }
}
