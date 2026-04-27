import type { Insertable, Kysely, Selectable } from "kysely";
import type { Database } from "../database";
import type { ChatMessageType, Json, Messages } from "../types";

export type Message = Selectable<Messages>;
export type MessageWithUser = Message & {
  user: { id: string; name: string | null; email: string } | null;
};
export type NewMessage = Insertable<Messages>;

export class MessageRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: {
    conversationId: number;
    role: "user" | "assistant" | "system";
    content: string;
    metadata?: Record<string, unknown> | null;
    createdAt?: Date;
  }) {
    return await this.database
      .insertInto("messages")
      .values({
        conversationId: data.conversationId,
        role: data.role,
        content: data.content,
        ...(data.metadata && { metadata: data.metadata as Json }),
        ...(data.createdAt && { createdAt: data.createdAt }),
      })
      .returning(["id", "conversationId", "role", "content", "metadata", "createdAt"])
      .executeTakeFirstOrThrow();
  }

  async findByConversationId(conversationId: number) {
    // Order by id instead of createdAt as a workaround for timezone inconsistencies.
    // Some messages have createdAt set via database default (local time) while others
    // are set explicitly via new Date() (UTC). See: https://linear.app/fifthdoor/issue/FIF-361
    return await this.database
      .selectFrom("messages")
      .where("conversationId", "=", conversationId)
      .select(["id", "conversationId", "role", "content", "metadata", "createdAt"])
      .orderBy("id", "asc")
      .execute();
  }

  async findLatest(conversationId: number, limit = 10) {
    return await this.database
      .selectFrom("messages")
      .where("conversationId", "=", conversationId)
      .selectAll()
      .orderBy("createdAt", "desc")
      .limit(limit)
      .execute();
  }

  async getConversationContext(conversationId: number) {
    const messages = await this.database
      .selectFrom("messages")
      .where("conversationId", "=", conversationId)
      .select(["role", "content"])
      .orderBy("createdAt", "asc")
      .execute();

    return messages.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    }));
  }

  async updateContent(
    messageId: number,
    content: string,
    metadata?: Record<string, unknown> | null,
  ) {
    const updateData: Record<string, unknown> = { content };
    if (metadata !== undefined) {
      updateData.metadata = metadata as Json;
    }
    return await this.database
      .updateTable("messages")
      .set(updateData)
      .where("id", "=", messageId)
      .returning(["id", "conversationId", "role", "content", "metadata", "createdAt"])
      .executeTakeFirstOrThrow();
  }

  async findByConversationIdWithUser(
    conversationId: number,
    limit: number = 100,
    offset: number = 0,
  ): Promise<MessageWithUser[]> {
    const rows = await this.database
      .selectFrom("messages")
      .leftJoin("user", "messages.userId", "user.id")
      .select([
        "messages.id",
        "messages.conversationId",
        "messages.userId",
        "messages.content",
        "messages.role",
        "messages.messageType",
        "messages.metadata",
        "messages.createdAt",
        "messages.updatedAt",
        "user.id as user.id",
        "user.name as user.name",
        "user.email as user.email",
      ])
      .where("conversationId", "=", conversationId)
      .orderBy("messages.createdAt", "desc")
      .limit(limit)
      .offset(offset)
      .execute();

    return rows.reverse().map((row) => {
      const result = row as typeof row & {
        "user.id"?: string;
        "user.name"?: string | null;
        "user.email"?: string;
      };

      return {
        id: result.id,
        conversationId: result.conversationId,
        userId: result.userId,
        content: result.content,
        role: result.role,
        messageType: result.messageType,
        metadata: result.metadata,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt,
        user: result["user.id"]
          ? {
              id: result["user.id"],
              name: result["user.name"] ?? null,
              email: result["user.email"]!,
            }
          : null,
      };
    });
  }

  async createBuilderMessage(data: {
    conversationId: number;
    userId?: string | null;
    content: string;
    messageType?: ChatMessageType;
    metadata?: Json;
  }): Promise<Message> {
    return await this.database
      .insertInto("messages")
      .values({
        conversationId: data.conversationId,
        role: "user",
        content: data.content,
        userId: data.userId || null,
        messageType: data.messageType || "user",
        metadata: data.metadata || null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createLLMResponse(
    conversationId: number,
    content: string,
    metadata: Json = {},
  ): Promise<Message> {
    return await this.database
      .insertInto("messages")
      .values({
        conversationId,
        role: "assistant",
        content,
        userId: null,
        messageType: "llm_response",
        metadata,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createSystemMessage(
    conversationId: number,
    content: string,
    metadata: Json = {},
  ): Promise<Message> {
    return await this.database
      .insertInto("messages")
      .values({
        conversationId,
        role: "system",
        content,
        userId: null,
        messageType: "system",
        metadata,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async deleteById(messageId: number, userId: string): Promise<boolean> {
    const result = await this.database
      .deleteFrom("messages")
      .where("id", "=", messageId)
      .where("userId", "=", userId)
      .execute();

    return Number(result[0]?.numDeletedRows || 0) > 0;
  }

  async findById(messageId: number): Promise<Message | undefined> {
    return await this.database
      .selectFrom("messages")
      .selectAll()
      .where("id", "=", messageId)
      .executeTakeFirst();
  }
}
