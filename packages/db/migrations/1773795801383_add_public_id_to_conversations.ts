import { type Kysely, sql } from "kysely";
import { customAlphabet } from "nanoid";

const createConversationPublicId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 10);

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("conversations").addColumn("public_id", "varchar(24)").execute();

  const conversations = await db
    .selectFrom("conversations")
    .select(["id"])
    .where("publicId", "is", null)
    .execute();

  for (const conversation of conversations) {
    await db
      .updateTable("conversations")
      .set({
        publicId: createConversationPublicId(),
      })
      .where("id", "=", conversation.id)
      .execute();
  }

  await sql`
    ALTER TABLE conversations
    ALTER COLUMN public_id SET NOT NULL
  `.execute(db);

  await db.schema
    .createIndex("conversations_public_id_idx")
    .on("conversations")
    .column("public_id")
    .unique()
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex("conversations_public_id_idx").execute();

  await db.schema.alterTable("conversations").dropColumn("public_id").execute();
}
