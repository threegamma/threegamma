import type { Kysely } from "kysely";

export async function seed(db: Kysely<any>): Promise<void> {
  console.log("Setting publishedGameVersionId for games with active versions...");

  // Get all active game versions
  const activeVersions = await db
    .selectFrom("gameVersions")
    .select(["id", "gameId", "version"])
    .where("isActive", "=", true)
    .execute();

  console.log(`Found ${activeVersions.length} active game versions`);

  // Group by gameId to find the latest version row for each game
  const gameToLatestVersionId = new Map<number, { id: number; version: number }>();
  for (const version of activeVersions) {
    const current = gameToLatestVersionId.get(version.gameId);
    if (!current || version.version > current.version) {
      gameToLatestVersionId.set(version.gameId, { id: version.id, version: version.version });
    }
  }

  // Update each game to point to its latest version
  for (const [gameId, { id: gameVersionId, version }] of gameToLatestVersionId.entries()) {
    await db
      .updateTable("games")
      .set({ publishedGameVersionId: gameVersionId })
      .where("id", "=", gameId)
      .execute();

    const game = await db
      .selectFrom("games")
      .select(["title"])
      .where("id", "=", gameId)
      .executeTakeFirst();

    console.log(`✅ Published game: ${game?.title} (version ${version})`);
  }

  console.log("Games publishing complete!");
}
