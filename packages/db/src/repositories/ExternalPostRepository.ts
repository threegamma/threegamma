import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface ExternalPost {
  id: number;
  postId: string;
  date: string;
  gameSlug: string;
  platform: string;
  subredditName: string | null;
  createdAt: Date;
}

export class ExternalPostRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: {
    postId: string;
    date: string;
    gameSlug: string;
    platform: string;
    subredditName?: string | null;
  }) {
    return await this.database
      .insertInto("externalPosts")
      .values({
        postId: data.postId,
        date: data.date,
        gameSlug: data.gameSlug,
        platform: data.platform,
        subredditName: data.subredditName ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findByGameSlugAndDate(gameSlug: string, date: string, platform: string) {
    return await this.database
      .selectFrom("externalPosts")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .where("date", "=", date)
      .where("platform", "=", platform)
      .executeTakeFirst();
  }

  async findPreviousDays(
    gameSlug: string,
    currentDate: string,
    platform: string,
    subredditName: string | undefined,
    limit: number = 5,
  ) {
    let query = this.database
      .selectFrom("externalPosts")
      .selectAll()
      .where("gameSlug", "=", gameSlug)
      .where("platform", "=", platform)
      .where("date", "<", currentDate);

    if (subredditName) {
      query = query.where("subredditName", "=", subredditName);
    }

    return await query.orderBy("date", "desc").limit(limit).execute();
  }
}
