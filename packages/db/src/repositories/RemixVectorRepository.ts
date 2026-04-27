import type { Selectable } from "kysely";
import type { KyselyDatabase } from "../database";
import type { GameRemixVectors } from "../types";

export type RemixVector = Selectable<GameRemixVectors>;

interface CreateRemixVectorInput {
  gameId: number;
  name: string;
  type: "slider" | "dropdown" | "toggle";
  options: unknown;
  description: string;
  defaultValue: unknown;
  minValue?: number;
  maxValue?: number;
}

export class RemixVectorRepository {
  constructor(private readonly database: KyselyDatabase) {}

  async create(
    data: CreateRemixVectorInput,
    txn: KyselyDatabase = this.database,
  ): Promise<RemixVector> {
    const result = await txn
      .insertInto("gameRemixVectors")
      .values({
        gameId: data.gameId,
        name: data.name,
        type: data.type,
        options: JSON.stringify(data.options),
        description: data.description,
        defaultValue: JSON.stringify(data.defaultValue),
        minValue: data.minValue ?? null,
        maxValue: data.maxValue ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async findById(id: number): Promise<RemixVector | null> {
    const result = await this.database
      .selectFrom("gameRemixVectors")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return result || null;
  }

  async findByGameId(gameId: number): Promise<RemixVector[]> {
    const results = await this.database
      .selectFrom("gameRemixVectors")
      .selectAll()
      .where("gameId", "=", gameId)
      .orderBy("createdAt", "asc")
      .execute();

    return results;
  }

  async update(
    id: number,
    data: Partial<
      Pick<
        Selectable<GameRemixVectors>,
        "name" | "type" | "options" | "description" | "minValue" | "maxValue"
      >
    >,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) {
      updateData.name = data.name;
    }
    if (data.type !== undefined) {
      updateData.type = data.type;
    }
    if (data.options !== undefined) {
      updateData.options = JSON.stringify(data.options);
    }
    if (data.description !== undefined) {
      updateData.description = data.description;
    }
    if (data.minValue !== undefined) {
      updateData.minValue = data.minValue;
    }
    if (data.maxValue !== undefined) {
      updateData.maxValue = data.maxValue;
    }

    await txn.updateTable("gameRemixVectors").set(updateData).where("id", "=", id).execute();
  }

  async delete(id: number, txn: KyselyDatabase = this.database): Promise<void> {
    await txn.deleteFrom("gameRemixVectors").where("id", "=", id).execute();
  }

  async deleteByGameId(gameId: number, txn: KyselyDatabase = this.database): Promise<void> {
    await txn.deleteFrom("gameRemixVectors").where("gameId", "=", gameId).execute();
  }
}
