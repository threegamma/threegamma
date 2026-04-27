import { type Kysely, sql } from "kysely";
import type { Database } from "../database";

export interface PuzzleFeedRow {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  coverImageUrl: string | null;
  chromeColor: string | null;
  manifest: unknown;
  estimatedDurationMinutes: number | null;
  ownerUsername: string | null;
  ownerAvatarUrl: string | null;
}

export interface PuzzleFeedQuery {
  cursor?: number | null;
  limit: number;
  cadence?: string | null;
  search?: string | null;
}

export interface PuzzleFeedResult {
  games: PuzzleFeedRow[];
  nextCursor: number | null;
}

export class PuzzleFeedRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async getFeed({ cursor, limit, cadence, search }: PuzzleFeedQuery): Promise<PuzzleFeedResult> {
    const offset = cursor ?? 0;

    let query = this.database
      .selectFrom("games")
      .innerJoin("gameTags", (join) =>
        join.onRef("gameTags.gameId", "=", "games.id").on("gameTags.tag", "=", "puzzle"),
      )
      .leftJoin("user", "games.ownerUserId", "user.id")
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
      ])
      .where("games.publishedGameVersionId", "is not", null)
      .where("games.evaluation", "=", false)
      .where(sql<boolean>`(games.manifest->>'maxPlayers')::integer = 1`)
      .orderBy(
        sql`COALESCE((
          SELECT COUNT(*)
          FROM matches m
          JOIN game_versions gv ON m.game_version_id = gv.id
          WHERE gv.game_id = games.id
          AND m.created_at > NOW() - INTERVAL '1 day'
          AND m.is_studio = false
        ), 0)`,
        "desc",
      )
      .orderBy("games.createdAt", "desc")
      .orderBy("games.id", "desc");

    if (search) {
      const escapedSearch = escapeLikePattern(search);
      const pattern = `%${escapedSearch}%`;
      query = query.where(
        sql<boolean>`(
          games.title ILIKE ${pattern} ESCAPE '\'
          OR games.subtitle ILIKE ${pattern} ESCAPE '\'
        )`,
      );
    }

    if (cadence) {
      query = query.innerJoin("gameTags as cadenceTag", (join) =>
        join.onRef("cadenceTag.gameId", "=", "games.id").on("cadenceTag.tag", "=", cadence),
      );
    }

    const rows = await query
      .offset(offset)
      .limit(limit + 1)
      .execute();

    const hasMore = rows.length > limit;
    const games = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? offset + limit : null;

    return { games, nextCursor };
  }
}

function escapeLikePattern(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}
