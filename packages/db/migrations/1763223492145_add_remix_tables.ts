import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create enum for remix vector types
  await db.schema
    .createType("remix_vector_type_enum")
    .asEnum(["slider", "dropdown", "toggle"])
    .execute();

  // Create game_remix_vectors table
  await db.schema
    .createTable("game_remix_vectors")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("type", sql`remix_vector_type_enum`, (col) => col.notNull())
    .addColumn("options", "jsonb", (col) => col.notNull())
    .addColumn("description", "text", (col) => col.notNull())
    .addColumn("default_value", "jsonb", (col) => col.notNull())
    .addColumn("min_value", "integer")
    .addColumn("max_value", "integer")
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create index on game_id for faster lookups
  await db.schema
    .createIndex("idx_game_remix_vectors_game_id")
    .on("game_remix_vectors")
    .column("game_id")
    .execute();

  // Create remix_sessions table
  await db.schema
    .createTable("remix_sessions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "text", (col) => col.notNull().references("user.id").onDelete("cascade"))
    .addColumn("base_game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("new_game_id", "integer", (col) => col.references("games.id").onDelete("set null"))
    .addColumn("theme", "text")
    .addColumn("game_parameters", "jsonb")
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("expires_at", "timestamptz", (col) =>
      col.notNull().defaultTo(sql`now() + interval '24 hours'`),
    )
    .execute();

  // Create index on user_id for faster lookups
  await db.schema
    .createIndex("idx_remix_sessions_user_id")
    .on("remix_sessions")
    .column("user_id")
    .execute();

  // Create index on expires_at for cleanup queries
  await db.schema
    .createIndex("idx_remix_sessions_expires_at")
    .on("remix_sessions")
    .column("expires_at")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop tables
  await db.schema.dropTable("remix_sessions").execute();
  await db.schema.dropTable("game_remix_vectors").execute();

  // Drop enum type
  await sql`DROP TYPE IF EXISTS remix_vector_type_enum`.execute(db);
}
