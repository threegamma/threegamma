import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Drop the existing check constraint
  await sql`
    ALTER TABLE games 
    DROP CONSTRAINT IF EXISTS games_leaderboard_mode_check
  `.execute(db);

  // Add the new check constraint with low_score included
  await sql`
    ALTER TABLE games 
    ADD CONSTRAINT games_leaderboard_mode_check 
    CHECK (leaderboard_mode IN ('competitive', 'high_score', 'low_score', 'win_loss', 'none'))
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the constraint with low_score
  await sql`
    ALTER TABLE games 
    DROP CONSTRAINT IF EXISTS games_leaderboard_mode_check
  `.execute(db);

  // Restore the original constraint without low_score
  await sql`
    ALTER TABLE games 
    ADD CONSTRAINT games_leaderboard_mode_check 
    CHECK (leaderboard_mode IN ('competitive', 'high_score', 'win_loss', 'none'))
  `.execute(db);
}
