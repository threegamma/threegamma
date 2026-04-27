import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Drop the default constraint temporarily
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Create new enum with both codegen and forge engine types
  await db.schema.createType("game_engine_type_new").asEnum(["codegen", "forge"]).execute();

  // Update the column to use the new enum type
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type_new USING engine::text::game_engine_type_new`.execute(
    db,
  );

  // Re-add the default constraint with the new enum
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'codegen'::game_engine_type_new`.execute(
    db,
  );

  // Drop the old enum type
  await sql`DROP TYPE game_engine_type`.execute(db);

  // Rename the new enum type to the original name
  await sql`ALTER TYPE game_engine_type_new RENAME TO game_engine_type`.execute(db);
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop the default constraint temporarily
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Create old enum with only codegen
  await db.schema.createType("game_engine_type_old").asEnum(["codegen"]).execute();

  // Update the column to use the old enum type (forge values will fail here)
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type_old USING engine::text::game_engine_type_old`.execute(
    db,
  );

  // Re-add the default constraint
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'codegen'::game_engine_type_old`.execute(
    db,
  );

  // Drop the current enum type
  await sql`DROP TYPE game_engine_type`.execute(db);

  // Rename the old enum type back
  await sql`ALTER TYPE game_engine_type_old RENAME TO game_engine_type`.execute(db);
}
