import type { Kysely } from "kysely";
import type { Database, KyselyDatabase } from "../database";

export class RulebookRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: { name: string; content: string; ownerUserId: string }) {
    return await this.database
      .insertInto("rulebooks")
      .values(data)
      .returning(["id", "name", "content", "ownerUserId", "createdAt", "updatedAt"])
      .executeTakeFirstOrThrow();
  }

  async findById(id: number) {
    return await this.database
      .selectFrom("rulebooks")
      .select(["id", "name", "content", "ownerUserId", "createdAt", "updatedAt"])
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async findByOwnerId(ownerUserId: string) {
    return await this.database
      .selectFrom("rulebooks")
      .select(["id", "name", "content", "ownerUserId", "createdAt", "updatedAt"])
      .where("ownerUserId", "=", ownerUserId)
      .orderBy("createdAt", "desc")
      .execute();
  }

  async update(
    id: number,
    data: Partial<Pick<import("../types").Rulebooks, "name" | "content">>,
    txn: KyselyDatabase = this.database,
  ) {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    // Only update fields that are provided
    if (data.name !== undefined) {
      updateData.name = data.name;
    }
    if (data.content !== undefined) {
      updateData.content = data.content;
    }

    return await txn.updateTable("rulebooks").set(updateData).where("id", "=", id).execute();
  }

  async delete(id: number) {
    return await this.database.deleteFrom("rulebooks").where("id", "=", id).executeTakeFirst();
  }
}
