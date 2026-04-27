import type { CardDeckContent, ChallengeContent } from "@fifth-door/schemas";
import type { Kysely } from "kysely";
import type { Database } from "../database";
import type { ContentSchemaType } from "../types";

type GameContentData = CardDeckContent | ChallengeContent;

interface CreateGameContentData {
  gameSlug: string;
  schemaType: ContentSchemaType;
  schemaVersion?: number;
  date?: string | null;
  content: GameContentData;
}

interface GameContentRow {
  id: number;
  gameSlug: string;
  schemaType: ContentSchemaType;
  schemaVersion: number;
  date: string | null;
  content: GameContentData;
  createdAt: Date;
}

interface CreateSubmissionData {
  gameSlug: string;
  userId: string;
  targetDate: string;
  content: Record<string, unknown>;
}

interface GameSubmissionListItem {
  id: number;
  gameSlug: string;
  userId: string;
  targetDate: string;
  content: Record<string, unknown>;
  createdAt: Date;
}

interface ListGameSubmissionsResult {
  rows: GameSubmissionListItem[];
  total: number;
  hasMore: boolean;
}

export class GameContentRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  /**
   * Get content by game slug and date (for daily games)
   */
  async getBySlugAndDate(gameSlug: string, date: string) {
    return await this.database
      .selectFrom("gameContent")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .where("date", "=", date)
      .executeTakeFirst();
  }

  /**
   * Get static content by game slug (for non-daily games, where date is NULL)
   */
  async getBySlug(gameSlug: string) {
    return await this.database
      .selectFrom("gameContent")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .where("date", "is", null)
      .executeTakeFirst();
  }

  /**
   * Get any content for a game slug (for remix templates).
   * First tries static content, then falls back to the most recent daily content.
   */
  async getTemplateContent(gameSlug: string) {
    // First try static content
    const staticContent = await this.getBySlug(gameSlug);
    if (staticContent) {
      return staticContent;
    }

    // Fall back to the most recent daily content
    return await this.database
      .selectFrom("gameContent")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .orderBy("date", "desc")
      .executeTakeFirst();
  }

  /**
   * Get content for a game - automatically handles daily vs static
   */
  async getForGame(gameSlug: string, date?: string) {
    if (date) {
      return this.getBySlugAndDate(gameSlug, date);
    }
    return this.getBySlug(gameSlug);
  }

  /**
   * Create new content
   */
  async create(data: CreateGameContentData) {
    return await this.database
      .insertInto("gameContent")
      .values({
        gameSlug: data.gameSlug,
        schemaType: data.schemaType,
        schemaVersion: data.schemaVersion ?? 1,
        date: data.date ?? null,
        content: JSON.stringify(data.content),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Upsert content - insert or update based on gameSlug and date
   */
  async upsert(data: CreateGameContentData) {
    const existing = await this.getForGame(data.gameSlug, data.date ?? undefined);

    if (existing) {
      return await this.database
        .updateTable("gameContent")
        .set({
          schemaType: data.schemaType,
          schemaVersion: data.schemaVersion ?? existing.schemaVersion,
          content: JSON.stringify(data.content),
        })
        .where("id", "=", existing.id)
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    return this.create(data);
  }

  /**
   * List all content rows for a game (static + daily).
   * Returns newest dates first (daily), then static (date null) last.
   */
  async listAllContent(gameSlug: string): Promise<GameContentRow[]> {
    const rows = await this.database
      .selectFrom("gameContent")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .orderBy("date", "desc")
      .execute();

    return rows as unknown as GameContentRow[];
  }

  /**
   * List all dates that have content for this game (daily content).
   * Returns dates in ascending order (oldest first).
   */
  async listContentDates(gameSlug: string): Promise<string[]> {
    const rows = await this.database
      .selectFrom("gameContent")
      .select(["date"])
      .where("gameSlug", "=", gameSlug)
      .where("date", "is not", null)
      .orderBy("date", "asc")
      .execute();

    return rows
      .map((r) => r.date)
      .filter((d): d is string => typeof d === "string" && d.length > 0);
  }

  // ============================================================================
  // SUBMISSIONS (user predictions, answers, etc.)
  // ============================================================================

  /**
   * Get a user's submission for a specific game and date
   */
  async getSubmission(gameSlug: string, userId: string, targetDate: string) {
    return await this.database
      .selectFrom("gameSubmissions")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .where("userId", "=", userId)
      .where("targetDate", "=", targetDate)
      .executeTakeFirst();
  }

  /**
   * Create a submission (will fail if user already submitted for this date)
   */
  async createSubmission(data: CreateSubmissionData) {
    return await this.database
      .insertInto("gameSubmissions")
      .values({
        gameSlug: data.gameSlug,
        userId: data.userId,
        targetDate: data.targetDate,
        content: JSON.stringify(data.content),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  /**
   * Upsert a submission - update if exists, create if not
   */
  async upsertSubmission(data: CreateSubmissionData) {
    const existing = await this.getSubmission(data.gameSlug, data.userId, data.targetDate);

    if (existing) {
      return await this.database
        .updateTable("gameSubmissions")
        .set({
          content: JSON.stringify(data.content),
        })
        .where("id", "=", existing.id)
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    return this.createSubmission(data);
  }

  /**
   * Check if user has already submitted for a specific date
   */
  async hasSubmitted(gameSlug: string, userId: string, targetDate: string): Promise<boolean> {
    const submission = await this.getSubmission(gameSlug, userId, targetDate);
    return !!submission;
  }

  /**
   * List submissions for a game (optionally filtered by target date)
   */
  async listSubmissions(params: {
    gameSlug: string;
    targetDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<ListGameSubmissionsResult> {
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;

    let baseQuery = this.database
      .selectFrom("gameSubmissions")
      .where("gameSlug", "=", params.gameSlug);

    if (params.targetDate) {
      baseQuery = baseQuery.where("targetDate", "=", params.targetDate);
    }

    const dataQuery = baseQuery
      .selectAll()
      .orderBy("createdAt", "desc")
      .limit(limit)
      .offset(offset);

    const countQuery = baseQuery.select((eb) => eb.fn.countAll<number>().as("count"));

    const [rows, countResult] = await Promise.all([
      dataQuery.execute(),
      countQuery.executeTakeFirst(),
    ]);

    return {
      rows: rows as unknown as GameSubmissionListItem[],
      total: Number(countResult?.count ?? 0),
      hasMore: rows.length === limit,
    };
  }
}

export type { CreateGameContentData, CreateSubmissionData, ListGameSubmissionsResult };
