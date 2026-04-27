import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Database } from "../database";
import type { ConversationType, Json } from "../types";

export interface BuilderSessionRow {
  id: number;
  publicId: string;
  gameId: number | null;
  metadata: unknown;
  createdAt: Date;
  gameTitle: string | null;
}

export interface ToolMessageRow {
  sessionId: number;
  toolName: string | null;
  toolOutput: unknown;
  createdAt: Date;
}

export interface FirstUserMessageRow {
  sessionId: number;
  firstMessageAt: string;
  content: string;
}

export interface SavedReport {
  id: number;
  report: string;
  metrics: Json;
  createdAt: Date;
}

export class GameGenReportRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  /** Fetch sessions of the given type created since the given date. */
  async findSessionsSince(type: ConversationType, since: Date): Promise<BuilderSessionRow[]> {
    return this.database
      .selectFrom("conversations")
      .leftJoin("games", "games.id", "conversations.gameId")
      .where("conversations.type", "=", type)
      .where("conversations.createdAt", ">=", since)
      .select([
        "conversations.id",
        "conversations.publicId",
        "conversations.gameId",
        "conversations.metadata",
        "conversations.createdAt",
        "games.title as gameTitle",
      ])
      .execute();
  }

  /** Batch-fetch all tool messages for the given session IDs. */
  async findToolMessages(sessionIds: number[]): Promise<ToolMessageRow[]> {
    if (sessionIds.length === 0) return [];

    return this.database
      .selectFrom("loomMessages")
      .where("sessionId", "in", sessionIds)
      .where("role", "=", "tool")
      .select(["sessionId", "toolName", "toolOutput", "createdAt"])
      .orderBy("id", "asc")
      .execute();
  }

  /** Get the first user message content and timestamp for each session. */
  async findFirstUserMessages(sessionIds: number[]): Promise<FirstUserMessageRow[]> {
    if (sessionIds.length === 0) return [];

    // Subquery: find the minimum message ID per session for user messages
    return this.database
      .selectFrom("loomMessages as m")
      .innerJoin(
        this.database
          .selectFrom("loomMessages")
          .where("sessionId", "in", sessionIds)
          .where("role", "=", "user")
          .select(["sessionId", sql<number>`min(id)`.as("minId")])
          .groupBy("sessionId")
          .as("first"),
        (join) => join.onRef("m.id", "=", "first.minId"),
      )
      .select(["m.sessionId", sql<string>`m.created_at`.as("firstMessageAt"), "m.content"])
      .execute();
  }

  /** Save a generated report with its metrics. */
  async saveReport(report: string, metrics: Json): Promise<SavedReport> {
    return this.database
      .insertInto("gameGenReports")
      .values({ report, metrics })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /** Get the most recent report. */
  async findLatestReport(): Promise<SavedReport | undefined> {
    return this.database
      .selectFrom("gameGenReports")
      .selectAll()
      .orderBy("createdAt", "desc")
      .limit(1)
      .executeTakeFirst();
  }
}
