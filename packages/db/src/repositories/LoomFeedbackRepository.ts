import type { Kysely } from "kysely";
import type { Database } from "../database";
import type { Json, LoomFeedbackSource } from "../types";

export interface LoomFeedbackRow {
  id: number;
  sessionId: number | null;
  userId: string;
  source: LoomFeedbackSource;
  feedbackText: string;
  title: string | null;
  description: string | null;
  gameId: number | null;
  matchId: number | null;
  matchState: Json | null;
  renderer: string | null;
  viewMode: string | null;
  slackMessageTs: string | null;
  createdAt: Date;
}

export interface CreateLoomFeedbackData {
  sessionId?: number | null;
  userId: string;
  source: LoomFeedbackSource;
  feedbackText: string;
  title?: string | null;
  description?: string | null;
  gameId?: number | null;
  matchId?: number | null;
  matchState?: Record<string, unknown> | null;
  renderer?: string | null;
  viewMode?: string | null;
}

export interface UpdateLoomFeedbackData {
  title?: string | null;
  description?: string | null;
  slackMessageTs?: string | null;
}

export class LoomFeedbackRepository {
  constructor(private database: Kysely<Database>) {}

  async create(data: CreateLoomFeedbackData): Promise<LoomFeedbackRow> {
    const row = await this.database
      .insertInto("loomFeedback")
      .values({
        sessionId: data.sessionId ?? null,
        userId: data.userId,
        source: data.source,
        feedbackText: data.feedbackText,
        title: data.title ?? null,
        description: data.description ?? null,
        gameId: data.gameId ?? null,
        matchId: data.matchId ?? null,
        matchState: data.matchState ? (data.matchState as Json) : null,
        renderer: data.renderer ?? null,
        viewMode: data.viewMode ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toFeedback(row);
  }

  async update(id: number, data: UpdateLoomFeedbackData): Promise<LoomFeedbackRow | null> {
    const row = await this.database
      .updateTable("loomFeedback")
      .set({
        title: data.title,
        description: data.description,
        slackMessageTs: data.slackMessageTs,
      })
      .where("id", "=", id)
      .returningAll()
      .executeTakeFirst();

    return row ? this.toFeedback(row) : null;
  }

  async findById(id: number): Promise<LoomFeedbackRow | null> {
    const row = await this.database
      .selectFrom("loomFeedback")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return row ? this.toFeedback(row) : null;
  }

  async findBySessionId(sessionId: number): Promise<LoomFeedbackRow[]> {
    const rows = await this.database
      .selectFrom("loomFeedback")
      .selectAll()
      .where("sessionId", "=", sessionId)
      .orderBy("id", "desc")
      .execute();

    return rows.map((r) => this.toFeedback(r));
  }

  async findRecent(limit = 50): Promise<LoomFeedbackRow[]> {
    const rows = await this.database
      .selectFrom("loomFeedback")
      .selectAll()
      .orderBy("id", "desc")
      .limit(limit)
      .execute();

    return rows.map((r) => this.toFeedback(r));
  }

  private toFeedback(row: {
    id: number;
    sessionId: number | null;
    userId: string;
    source: LoomFeedbackSource;
    feedbackText: string;
    title: string | null;
    description: string | null;
    gameId: number | null;
    matchId: number | null;
    matchState: Json | null;
    renderer: string | null;
    viewMode: string | null;
    slackMessageTs: string | null;
    createdAt: Date;
  }): LoomFeedbackRow {
    return {
      id: row.id,
      sessionId: row.sessionId,
      userId: row.userId,
      source: row.source,
      feedbackText: row.feedbackText,
      title: row.title,
      description: row.description,
      gameId: row.gameId,
      matchId: row.matchId,
      matchState: row.matchState,
      renderer: row.renderer,
      viewMode: row.viewMode,
      slackMessageTs: row.slackMessageTs,
      createdAt: row.createdAt,
    };
  }
}
