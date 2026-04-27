import { createHash } from "node:crypto";
import type { Kysely } from "kysely";
import type { Database } from "../src";

// Hardcoded test API key for local development
// This key is used by local-dev.ts and only works against seeded dev databases
const DEV_API_KEY = "fd_dev_test_key_do_not_use_in_production";
const DEV_API_KEY_HASH = createHash("sha256").update(DEV_API_KEY).digest("hex");

interface SubredditMappingConfig {
  subredditName: string;
  gameSlug: string;
  postName: string;
  isDev?: boolean;
}

// Define mappings here - you can add/edit these
// isDev: true means the mapping gets the dev API key (for local testing)
const SUBREDDIT_MAPPINGS: SubredditMappingConfig[] = [
  {
    subredditName: "fifthdoor_dev",
    gameSlug: "loom-reddit-says",
    postName: "Reddit Says",
    isDev: true,
  },
  {
    subredditName: "fifthdoor_dev_dev",
    gameSlug: "loom-reddit-says",
    postName: "Reddit Says",
    isDev: true,
  },
  { subredditName: "survey_says", gameSlug: "survey-says-daily", postName: "Survey Says" },
  {
    subredditName: "fd_survey_says_dev",
    gameSlug: "survey-says-daily",
    postName: "Survey Says",
    isDev: true,
  },
  {
    subredditName: "whats_the_password",
    gameSlug: "password-daily",
    postName: "What's The Password?",
  },
  {
    subredditName: "fd_password_plz_dev",
    gameSlug: "password-daily",
    postName: "What's The Password?",
    isDev: true,
  },
  // Add more mappings as needed
];

export async function seed(db: Kysely<Database>): Promise<void> {
  console.log("🔗 Seeding subreddit game mappings...");

  // Get all games to map slugs to IDs
  const games = await db.selectFrom("games").select(["id", "slug"]).execute();

  const gameBySlug = Object.fromEntries(games.map((g) => [g.slug, g.id]));

  for (const mapping of SUBREDDIT_MAPPINGS) {
    const gameId = gameBySlug[mapping.gameSlug];

    if (!gameId) {
      console.warn(
        `⚠️  Game not found: ${mapping.gameSlug}, skipping mapping for ${mapping.subredditName}`,
      );
      continue;
    }

    // Check if mapping already exists
    const existing = await db
      .selectFrom("subredditGameMappings")
      .select("id")
      .where("subredditName", "=", mapping.subredditName)
      .executeTakeFirst();

    if (existing) {
      console.log(`✅ Mapping already exists for ${mapping.subredditName}, skipping`);
      continue;
    }

    try {
      await db
        .insertInto("subredditGameMappings")
        .values({
          subredditName: mapping.subredditName,
          gameId: gameId,
          postName: mapping.postName ?? null,
          apiKeyHash: mapping.isDev ? DEV_API_KEY_HASH : null,
          status: "verified",
        })
        .execute();

      console.log(
        `✅ Created mapping: ${mapping.subredditName} → ${mapping.gameSlug}${mapping.isDev ? " (with dev API key)" : ""}`,
      );
    } catch (error) {
      console.error(`❌ Failed to create mapping for ${mapping.subredditName}:`, error);
    }
  }
}

// Export the dev API key for use in local-dev.ts documentation
export const DEV_TEST_API_KEY = DEV_API_KEY;
