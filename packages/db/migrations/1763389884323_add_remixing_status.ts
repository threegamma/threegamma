import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Drop the old check constraint
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_status_check`.execute(db);

  // Add the new check constraint with remixing and generating_remix
  await sql`
    ALTER TABLE games ADD CONSTRAINT games_status_check 
    CHECK (status IN ('creating_rulebook', 'rulebook_submitted', 'generating', 'remixing', 'generating_remix', 'draft', 'published', 'generation_failed', 'canceled'))
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the new check constraint
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_status_check`.execute(db);

  // Add back the old check constraint without remixing or generating_remix
  await sql`
    ALTER TABLE games ADD CONSTRAINT games_status_check 
    CHECK (status IN ('creating_rulebook', 'rulebook_submitted', 'generating', 'draft', 'published', 'generation_failed', 'canceled'))
  `.execute(db);
}
