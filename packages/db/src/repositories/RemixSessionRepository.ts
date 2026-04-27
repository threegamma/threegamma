import type { Selectable } from "kysely";
import type { KyselyDatabase } from "../database";
import type { RemixSessions } from "../types";

export type RemixSession = Selectable<RemixSessions>;

interface CreateRemixSessionInput {
  userId: string;
  baseGameId: number;
  theme?: string;
  gameParameters?: unknown;
}

export class RemixSessionRepository {
  constructor(private readonly database: KyselyDatabase) {}

  async create(
    data: CreateRemixSessionInput,
    txn: KyselyDatabase = this.database,
  ): Promise<RemixSession> {
    const result = await txn
      .insertInto("remixSessions")
      .values({
        userId: data.userId,
        baseGameId: data.baseGameId,
        newGameId: null,
        theme: data.theme ?? null,
        gameParameters: data.gameParameters ? JSON.stringify(data.gameParameters) : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async findById(id: number): Promise<RemixSession | null> {
    const result = await this.database
      .selectFrom("remixSessions")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return result || null;
  }

  async findByUserId(userId: string): Promise<RemixSession[]> {
    const results = await this.database
      .selectFrom("remixSessions")
      .selectAll()
      .where("userId", "=", userId)
      .where("expiresAt", ">", new Date())
      .orderBy("createdAt", "desc")
      .execute();

    return results;
  }

  async findActiveByUserAndGame(userId: string, baseGameId: number): Promise<RemixSession | null> {
    const result = await this.database
      .selectFrom("remixSessions")
      .selectAll()
      .where("userId", "=", userId)
      .where("baseGameId", "=", baseGameId)
      .where("expiresAt", ">", new Date())
      .orderBy("createdAt", "desc")
      .executeTakeFirst();

    return result || null;
  }

  async update(
    id: number,
    data: Partial<
      Pick<Selectable<RemixSessions>, "theme" | "artStyle" | "gameParameters" | "newGameId">
    >,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    const updateData: Record<string, unknown> = {};

    if (data.theme !== undefined) {
      updateData.theme = data.theme;
    }
    if (data.artStyle !== undefined) {
      updateData.artStyle = data.artStyle;
    }
    if (data.gameParameters !== undefined) {
      updateData.gameParameters = JSON.stringify(data.gameParameters);
    }
    if (data.newGameId !== undefined) {
      updateData.newGameId = data.newGameId;
    }

    await txn.updateTable("remixSessions").set(updateData).where("id", "=", id).execute();
  }

  async delete(id: number, txn: KyselyDatabase = this.database): Promise<void> {
    await txn.deleteFrom("remixSessions").where("id", "=", id).execute();
  }

  async deleteExpired(txn: KyselyDatabase = this.database): Promise<number> {
    const result = await txn
      .deleteFrom("remixSessions")
      .where("expiresAt", "<=", new Date())
      .executeTakeFirst();

    return Number(result.numDeletedRows || 0);
  }
}
