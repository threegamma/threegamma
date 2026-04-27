import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Make player_id nullable for system messages
  await db.schema
    .alterTable("chat_messages")
    .alterColumn("player_id", (col) => col.dropNotNull())
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Revert player_id to not null (but first update any null values)
  await db
    .updateTable("chat_messages")
    .set({ player_id: 0 })
    .where("player_id", "is", null)
    .execute();

  await db.schema
    .alterTable("chat_messages")
    .alterColumn("player_id", (col) => col.setNotNull())
    .execute();
}
