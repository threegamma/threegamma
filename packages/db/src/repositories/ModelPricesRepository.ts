import type { Kysely, Selectable } from "kysely";
import type { Database } from "../database";
import type { ModelPrices } from "../types";

export type ModelPrice = Selectable<ModelPrices>;

export class ModelPricesRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findAll(): Promise<ModelPrice[]> {
    return await this.database.selectFrom("modelPrices").selectAll().execute();
  }

  async findByModelKey(modelKey: string): Promise<ModelPrice | undefined> {
    return await this.database
      .selectFrom("modelPrices")
      .selectAll()
      .where("modelKey", "=", modelKey)
      .executeTakeFirst();
  }
}
