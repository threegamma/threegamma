import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Kysely } from "kysely";

/**
 * Seed Loom game content from JSON files in game directories.
 *
 * For each seeded Loom game (slug starting with "loom-"):
 * 1. Find the game directory in packages/loom/src/games/
 * 2. Look for JSON files matching content types (e.g., puzzles.json)
 * 3. Insert each item into loom_game_content table
 *
 * JSON file format: Array of content objects
 * Example puzzles.json:
 * [
 *   { "category": "PHRASE", "phrase": "BREAK A LEG" },
 *   { "category": "MOVIE TITLE", "phrase": "THE WIZARD OF OZ" }
 * ]
 */
export async function seed(db: Kysely<any>): Promise<void> {
  console.log("📦 Seeding Loom game content from JSON files...");

  // Find loom package games directory
  const loomGamesDir = findLoomGamesDir();
  if (!loomGamesDir) {
    console.log("  ⚠️  Could not find loom games directory, skipping content seeding");
    return;
  }

  // Get all games from database (both "loom-" prefixed and direct slug matches)
  // Example games can be accessed via either slug format
  const allGames = await db.selectFrom("games").select(["id", "slug"]).execute();

  // Build a map of directory -> games that should receive content
  // This handles both "loom-wheel-of-words" and "wheel-of-words" pointing to same content
  const dirToGames = new Map<string, Array<{ id: number; slug: string }>>();

  for (const game of allGames) {
    // Normalize slug to directory name
    const gameDir = game.slug.startsWith("loom-") ? game.slug.replace("loom-", "") : game.slug;
    const gamePath = path.join(loomGamesDir, gameDir);

    if (!existsSync(gamePath)) {
      continue;
    }

    if (!dirToGames.has(gameDir)) {
      dirToGames.set(gameDir, []);
    }
    dirToGames.get(gameDir)!.push(game);
  }

  for (const [gameDir, games] of dirToGames) {
    const gamePath = path.join(loomGamesDir, gameDir);

    // Find all JSON files in the game directory
    const files = readdirSync(gamePath).filter((f) => f.endsWith(".json"));

    for (const file of files) {
      const contentType = file.replace(".json", ""); // e.g., "puzzles"
      const filePath = path.join(gamePath, file);

      try {
        const fileContent = readFileSync(filePath, "utf-8");
        const items = JSON.parse(fileContent);

        if (!Array.isArray(items)) {
          console.log(`  ⚠️  ${gameDir}/${file}: Expected array, skipping`);
          continue;
        }

        // Seed content for ALL games that map to this directory
        for (const game of games) {
          // Check if content already exists for this game/type
          const existing = await db
            .selectFrom("loomGameContent")
            .select("id")
            .where("gameId", "=", game.id)
            .where("contentType", "=", contentType)
            .executeTakeFirst();

          if (existing) {
            console.log(`  ⏭️  ${game.slug}/${contentType}: Already seeded, skipping`);
            continue;
          }

          // Insert each item as a separate content row
          let insertedCount = 0;
          for (const item of items) {
            const jsonContent = JSON.stringify(item);
            await db
              .insertInto("loomGameContent")
              .values({
                gameId: game.id,
                contentType,
                key: null,
                playerId: null,
                content: jsonContent,
                seededContent: jsonContent,
              })
              .execute();
            insertedCount++;
          }

          console.log(`  ✅ ${game.slug}/${contentType}: Seeded ${insertedCount} items`);
        }
      } catch (error) {
        console.log(
          `  ❌ ${gameDir}/${file}: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }
  }

  console.log("📦 Loom game content seeding complete!");
}

/**
 * Find the loom games directory by traversing up from this file.
 */
function findLoomGamesDir(): string | null {
  // Start from the db package and look for the loom package
  let current = __dirname;

  for (let i = 0; i < 10; i++) {
    const loomPath = path.join(current, "packages", "loom", "src", "games");
    if (existsSync(loomPath)) {
      return loomPath;
    }

    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return null;
}
