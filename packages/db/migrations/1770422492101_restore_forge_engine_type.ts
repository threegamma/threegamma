import { type Kysely, sql } from "kysely";

// Migration 1770360576944 mistakenly converted ALL game versions to engine='loom',
// including legacy Forge games (Lua). This restores 'forge' and reclassifies them.
//
// Uses the rename-recreate pattern instead of ALTER TYPE ADD VALUE because
// ADD VALUE can't be used in the same transaction as statements that reference
// the new value, and Kysely runs all pending migrations in a single transaction.

export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);
  await sql`ALTER TYPE game_engine_type RENAME TO game_engine_type_old`.execute(db);
  await sql`CREATE TYPE game_engine_type AS ENUM ('forge', 'loom')`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type USING engine::text::game_engine_type`.execute(
    db,
  );
  await sql`DROP TYPE game_engine_type_old`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'loom'`.execute(db);

  // Forge games are written in Lua (code starts with '--', a Lua comment).
  // Loom games are TypeScript and store code in the `files` JSONB column.
  await db
    .updateTable("game_versions")
    .set({ engine: "forge" })
    .where(sql<boolean>`code LIKE '--%'`)
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db
    .updateTable("game_versions")
    .set({ engine: "loom" })
    .where("engine", "=", "forge")
    .execute();

  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);
  await sql`ALTER TYPE game_engine_type RENAME TO game_engine_type_old`.execute(db);
  await sql`CREATE TYPE game_engine_type AS ENUM ('loom')`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type USING engine::text::game_engine_type`.execute(
    db,
  );
  await sql`DROP TYPE game_engine_type_old`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'loom'`.execute(db);
}
