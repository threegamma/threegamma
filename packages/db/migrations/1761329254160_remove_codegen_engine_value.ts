import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Drop default to allow enum replacement
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Ensure all existing rows use the forge engine before removing codegen enum
  await sql`UPDATE game_versions SET engine = 'forge' WHERE engine <> 'forge'`.execute(db);

  // Create new enum containing only the forge engine
  await db.schema.createType("game_engine_type_new").asEnum(["forge"]).execute();

  // Swap column to the new enum type
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type_new USING engine::text::game_engine_type_new`.execute(
    db,
  );

  // Restore default pointing at forge engine
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'forge'::game_engine_type_new`.execute(
    db,
  );

  // Drop old enum and rename replacement
  await sql`DROP TYPE game_engine_type`.execute(db);
  await sql`ALTER TYPE game_engine_type_new RENAME TO game_engine_type`.execute(db);
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Recreate enum with both forge and codegen for rollback
  await db.schema.createType("game_engine_type_old").asEnum(["codegen", "forge"]).execute();

  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type_old USING engine::text::game_engine_type_old`.execute(
    db,
  );

  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'codegen'::game_engine_type_old`.execute(
    db,
  );

  await sql`DROP TYPE game_engine_type`.execute(db);
  await sql`ALTER TYPE game_engine_type_old RENAME TO game_engine_type`.execute(db);
}
