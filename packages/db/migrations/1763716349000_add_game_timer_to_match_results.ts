import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add game_timer_accumulated column to match_results table
  await db.schema
    .alterTable("match_results")
    .addColumn("game_timer_accumulated", "numeric")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Remove game_timer_accumulated column from match_results table
  await db.schema.alterTable("match_results").dropColumn("game_timer_accumulated").execute();
}
