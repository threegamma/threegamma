import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("user_achievements")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("achievement_slug", "varchar(50)", (col) => col.notNull())
    .addColumn("match_id", "integer", (col) => col.references("matches.id").onDelete("set null"))
    .addColumn("earned_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("user_achievements_user_id_slug_unique", ["user_id", "achievement_slug"])
    .execute();

  await db.schema
    .createIndex("idx_user_achievements_user_id")
    .on("user_achievements")
    .column("user_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("user_achievements").ifExists().cascade().execute();
}
