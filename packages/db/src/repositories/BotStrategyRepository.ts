import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface BotStrategy {
  currentPlan: string;
  strategicNotes: string[];
  adaptations: string;
}

const EMPTY_STRATEGY: BotStrategy = {
  currentPlan: "",
  strategicNotes: [],
  adaptations: "",
};

export class BotStrategyRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findByMatchAndPlayer(matchId: number, playerId: number): Promise<BotStrategy | null> {
    const row = await this.database
      .selectFrom("botStrategies")
      .select(["strategy"])
      .where("matchId", "=", matchId)
      .where("playerId", "=", playerId)
      .executeTakeFirst();

    if (!row) return null;
    return row.strategy as unknown as BotStrategy;
  }

  async getOrCreate(matchId: number, playerId: number): Promise<BotStrategy> {
    await this.database
      .insertInto("botStrategies")
      .values({
        matchId,
        playerId,
        strategy: JSON.stringify(EMPTY_STRATEGY),
      })
      .onConflict((oc) => oc.columns(["matchId", "playerId"]).doNothing())
      .execute();

    const row = await this.findByMatchAndPlayer(matchId, playerId);
    return row ?? { ...EMPTY_STRATEGY };
  }

  async upsert(matchId: number, playerId: number, strategy: BotStrategy): Promise<void> {
    const strategyJson = JSON.stringify(strategy);
    await this.database
      .insertInto("botStrategies")
      .values({
        matchId,
        playerId,
        strategy: strategyJson,
      })
      .onConflict((oc) =>
        oc.columns(["matchId", "playerId"]).doUpdateSet({
          strategy: strategyJson,
          updatedAt: new Date(),
        }),
      )
      .execute();
  }

  async deleteForMatch(matchId: number): Promise<void> {
    await this.database.deleteFrom("botStrategies").where("matchId", "=", matchId).execute();
  }
}
