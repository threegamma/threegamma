// Re-ordered migration: original timestamp 1774291237000 was before already-executed migrations.
import { type Kysely, sql } from "kysely";

function extractChromeColor(files: Record<string, string>): string | undefined {
  const cssPath = Object.keys(files).find((p) => p.endsWith("client/styles.css"));
  if (!cssPath) return undefined;
  const css = files[cssPath];
  const chromeMatch = css.match(/--game-chrome:\s*([^;]+)/);
  if (chromeMatch) return chromeMatch[1].trim();
  const primaryMatch = css.match(/--game-primary:\s*([^;]+)/);
  if (primaryMatch) return primaryMatch[1].trim();
  return undefined;
}

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("games").addColumn("chrome_color", "text").execute();

  // Backfill from active game versions' client/styles.css
  const rows = await sql<{ gameId: number; files: string }>`
    SELECT DISTINCT ON (gv.game_id) gv.game_id AS "gameId", gv.files::text AS files
    FROM game_versions gv
    WHERE gv.is_active = true
      AND gv.files IS NOT NULL
      AND jsonb_typeof(gv.files) = 'object'
      AND gv.files <> '{}'::jsonb
    ORDER BY gv.game_id, gv.version DESC
  `.execute(db);

  for (const row of rows.rows) {
    let files: Record<string, string>;
    try {
      files = typeof row.files === "string" ? JSON.parse(row.files) : row.files;
    } catch {
      continue;
    }
    const color = extractChromeColor(files);
    if (color) {
      await sql`UPDATE games SET chrome_color = ${color} WHERE id = ${row.gameId}`.execute(db);
    }
  }
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("games").dropColumn("chrome_color").execute();
}
