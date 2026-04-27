import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create plan status enum
  await db.schema
    .createType("plan_status_enum")
    .asEnum(["pending_approval", "accepted", "rejected"])
    .execute();

  // Create builder_modification_plans table
  await db.schema
    .createTable("builder_modification_plans")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("change_description", "text", (col) => col.notNull())
    .addColumn("plan_summary", "text", (col) => col.notNull())
    .addColumn("todo_list", "text", (col) => col.notNull())
    .addColumn("status", sql`plan_status_enum`, (col) =>
      col.notNull().defaultTo("pending_approval"),
    )
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes for better query performance
  await db.schema
    .createIndex("builder_modification_plans_game_id_idx")
    .on("builder_modification_plans")
    .column("game_id")
    .execute();

  await db.schema
    .createIndex("builder_modification_plans_game_version_id_idx")
    .on("builder_modification_plans")
    .column("game_version_id")
    .execute();

  await db.schema
    .createIndex("builder_modification_plans_status_idx")
    .on("builder_modification_plans")
    .column("status")
    .execute();

  await db.schema
    .createIndex("builder_modification_plans_created_at_idx")
    .on("builder_modification_plans")
    .column("created_at")
    .execute();

  // Add update trigger for builder_modification_plans
  await sql`CREATE TRIGGER update_builder_modification_plans_updated_at BEFORE UPDATE ON builder_modification_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop trigger
  await sql`DROP TRIGGER IF EXISTS update_builder_modification_plans_updated_at ON builder_modification_plans`.execute(
    db,
  );

  // Drop indexes
  await db.schema.dropIndex("builder_modification_plans_created_at_idx").ifExists().execute();
  await db.schema.dropIndex("builder_modification_plans_status_idx").ifExists().execute();
  await db.schema.dropIndex("builder_modification_plans_game_version_id_idx").ifExists().execute();
  await db.schema.dropIndex("builder_modification_plans_game_id_idx").ifExists().execute();

  // Drop table
  await db.schema.dropTable("builder_modification_plans").ifExists().cascade().execute();

  // Drop enum
  await sql`DROP TYPE IF EXISTS plan_status_enum`.execute(db);
}
