import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Drop default constraint
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Create new enum with forge, canvas, and loom
  await db.schema.createType("game_engine_type_new").asEnum(["forge", "canvas", "loom"]).execute();

  // Update column to use new enum
  await sql`
    ALTER TABLE game_versions
    ALTER COLUMN engine TYPE game_engine_type_new
    USING engine::text::game_engine_type_new
  `.execute(db);

  // Restore default
  await sql`
    ALTER TABLE game_versions
    ALTER COLUMN engine SET DEFAULT 'forge'::game_engine_type_new
  `.execute(db);

  // Drop old enum and rename
  await sql`DROP TYPE game_engine_type`.execute(db);
  await sql`ALTER TYPE game_engine_type_new RENAME TO game_engine_type`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop default constraint
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);

  // Update any loom engines to forge before removing loom from enum
  await sql`UPDATE game_versions SET engine = 'forge' WHERE engine = 'loom'`.execute(db);

  // Create old enum with forge and canvas
  await db.schema.createType("game_engine_type_old").asEnum(["forge", "canvas"]).execute();

  // Update column to use old enum
  await sql`
    ALTER TABLE game_versions
    ALTER COLUMN engine TYPE game_engine_type_old
    USING engine::text::game_engine_type_old
  `.execute(db);

  // Restore default
  await sql`
    ALTER TABLE game_versions
    ALTER COLUMN engine SET DEFAULT 'forge'::game_engine_type_old
  `.execute(db);

  // Drop new enum and rename
  await sql`DROP TYPE game_engine_type`.execute(db);
  await sql`ALTER TYPE game_engine_type_old RENAME TO game_engine_type`.execute(db);
}
