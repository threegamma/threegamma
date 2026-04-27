import type { Insertable, Kysely, Selectable } from "kysely";
import type { Database } from "../database";
import type { ChatMessages, Json } from "../types";

export type ChatMessage = Selectable<ChatMessages>;
export type ChatMessageWithUser = ChatMessage & {
  user: { id: string; name: string | null; email: string } | null;
};
export type NewChatMessage = Insertable<ChatMessages>;

export class ChatRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findByMatchId(
    matchId: number,
    limit: number = 100,
    offset: number = 0,
  ): Promise<ChatMessageWithUser[]> {
    const rows = await this.database
      .selectFrom("chatMessages")
      .leftJoin("user", "chatMessages.userId", "user.id")
      .select([
        "chatMessages.id",
        "chatMessages.matchId",
        "chatMessages.userId",
        "chatMessages.playerId",
        "chatMessages.message",
        "chatMessages.messageType",
        "chatMessages.parentMessageId",
        "chatMessages.metadata",
        "chatMessages.createdAt",
        "chatMessages.updatedAt",
        "user.id as user.id",
        "user.name as user.name",
        "user.email as user.email",
      ])
      .where("matchId", "=", matchId)
      .orderBy("chatMessages.createdAt", "desc")
      .limit(limit)
      .offset(offset)
      .execute();

    // Reverse the order to display messages chronologically (oldest to newest)
    // but we fetched them in reverse order to get the latest messages first
    return rows.reverse().map((row) => {
      const result = row as typeof row & {
        "user.id"?: string;
        "user.name"?: string | null;
        "user.email"?: string;
      };

      return {
        id: result.id,
        matchId: result.matchId,
        userId: result.userId,
        playerId: result.playerId,
        message: result.message,
        messageType: result.messageType,
        parentMessageId: result.parentMessageId,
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

  async create(message: NewChatMessage): Promise<ChatMessage> {
    return await this.database
      .insertInto("chatMessages")
      .values(message)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async deleteById(messageId: number, userId: string): Promise<boolean> {
    const result = await this.database
      .deleteFrom("chatMessages")
      .where("id", "=", messageId)
      .where("userId", "=", userId) // Only allow users to delete their own messages
      .execute();

    return Number(result[0]?.numDeletedRows || 0) > 0;
  }

  async findById(messageId: number): Promise<ChatMessage | undefined> {
    return await this.database
      .selectFrom("chatMessages")
      .selectAll()
      .where("id", "=", messageId)
      .executeTakeFirst();
  }

  async deleteAllByMatchId(matchId: number): Promise<void> {
    await this.database.deleteFrom("chatMessages").where("matchId", "=", matchId).execute();
  }

  async countByMatchId(matchId: number): Promise<number> {
    const result = await this.database
      .selectFrom("chatMessages")
      .select((eb) => eb.fn.count("id").as("count"))
      .where("matchId", "=", matchId)
      .executeTakeFirstOrThrow();

    return Number(result.count);
  }

  async createLLMResponse(
    matchId: number,
    parentMessageId: number | null,
    message: string,
    metadata: Json = {},
  ): Promise<ChatMessage> {
    return await this.database
      .insertInto("chatMessages")
      .values({
        matchId,
        userId: null, // No user for system messages
        playerId: null, // No player for system messages
        message,
        messageType: "llm_response",
        parentMessageId,
        metadata,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createSystemMessage(
    matchId: number,
    message: string,
    metadata: Json = {},
  ): Promise<ChatMessage> {
    return await this.database
      .insertInto("chatMessages")
      .values({
        matchId,
        userId: null, // No user for system messages
        playerId: null, // No player for system messages
        message,
        messageType: "system",
        parentMessageId: null,
        metadata,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }
}
