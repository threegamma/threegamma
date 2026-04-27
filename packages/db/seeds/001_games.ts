import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import type { Kysely } from "kysely";

async function readRulebook(gameSlug: string): Promise<string | null> {
  try {
    const workspaceRoot = await findWorkspaceRoot();
    const rulebookPath = join(workspaceRoot, "examples", "rulebooks", `${gameSlug}.md`);

    if (existsSync(rulebookPath)) {
      return readFileSync(rulebookPath, "utf-8");
    }

    console.warn(`Rulebook not found for game ${gameSlug} at ${rulebookPath}`);
    return null;
  } catch (error) {
    console.warn(
      `Error reading rulebook for ${gameSlug}:`,
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

// Exported game data for use by import scripts and seeds
export const GAME_DATA_MAP: Record<
  string,
  {
    title: string;
    subtitle: string;
    minPlayers: number;
    maxPlayers: number;
    coverImageUrl: string | null;
    remixable: boolean;
    estimatedDurationMinutes: number;
    leaderboardMode: "competitive" | "high_score" | "low_score" | "win_loss" | "none";
    playStyle?: "standard" | "daily";
  }
> = {
  crazy8s: {
    title: "Crazy 8s",
    subtitle:
      "A fast-paced card game where players race to get rid of all their cards by matching suits or ranks.",
    minPlayers: 2,
    maxPlayers: 7,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/1/cover.webp",
    remixable: true,
    estimatedDurationMinutes: 15,
    leaderboardMode: "competitive",
  },
  thirtyone: {
    title: "31 (Thirty-One)",
    subtitle:
      "A gambling card game where players try to collect cards that total as close to 31 as possible in the same suit.",
    minPlayers: 2,
    maxPlayers: 9,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/2/cover.webp",
    remixable: true,
    estimatedDurationMinutes: 20,
    leaderboardMode: "competitive",
  },
  "instant-win": {
    title: "Instant Win",
    subtitle:
      "Press the button to win instantly. A test game for demonstrating the winner screen widget.",
    minPlayers: 1,
    maxPlayers: 1,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: false,
    estimatedDurationMinutes: 1,
    leaderboardMode: "high_score",
  },
  "ycombinator-against-humanity": {
    title: "YCombinator Against Humanity",
    subtitle:
      "A party game for horrible founders. Players compete to create the funniest combinations by matching answer cards to startup-themed prompts.",
    minPlayers: 4,
    maxPlayers: 20,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/4/cover.webp",
    remixable: true,
    estimatedDurationMinutes: 60,
    leaderboardMode: "competitive",
  },
  concentration: {
    title: "Concentration",
    subtitle:
      "A memory matching card game. Players flip two cards at a time to find matching pairs.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 10,
    leaderboardMode: "competitive",
  },
  fifthdoordle: {
    title: "FifthDoorDle",
    subtitle:
      "A 2-player word guessing game inspired by Wordle. Challenge a friend or see if you can stump our AI Bots!",
    minPlayers: 2,
    maxPlayers: 2,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 10,
    leaderboardMode: "competitive",
  },
  "love-letter": {
    title: "Love Letter",
    subtitle:
      "A deduction and risk-taking card game. Players compete to deliver their love letter to the Princess by being the last player standing or holding the highest-value card at round end. The first player to win the required number of rounds wins the game.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 15,
    leaderboardMode: "competitive",
  },
  "plague-poker": {
    title: "Plague Poker",
    subtitle:
      "A bluffing card game where players pass unwanted diseases, trying not to collect too many of one type. Avoid getting 4 of the same disease!",
    minPlayers: 2,
    maxPlayers: 6,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 15,
    leaderboardMode: "competitive",
  },
  "clown-car": {
    title: "Clown Car",
    subtitle:
      "A press-your-luck card game where you draw cards to build a row of unique numbers. Reach 200 points to win, but draw a duplicate and you bust!",
    minPlayers: 3,
    maxPlayers: 6,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "competitive",
  },
  "monster-clash": {
    title: "Monster Clash",
    subtitle:
      "A fast-paced combat card game where players battle with monsters to eliminate all opponents.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "competitive",
  },
  "apprentices-apprentice": {
    title: "The Apprentice's Apprentice",
    subtitle: "Race to be Trump's VP",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "competitive",
  },
  "wall-street-bets": {
    title: "Wall Street Bets",
    subtitle: "Trade stonks over 20 turns to make the most money possible. Diamond hands bitches",
    minPlayers: 1,
    maxPlayers: 1,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "high_score",
  },
  "wordsmith-arena": {
    title: "Wordsmith Arena",
    subtitle:
      "A word chain game where players submit words that connect to the current word. The player with the highest creativity rating wins the turn.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "competitive",
  },
  "survey-says": {
    title: "Survey Says",
    subtitle: "A survey guessing game where players answer questions to win points.",
    minPlayers: 1,
    maxPlayers: 1,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 30,
    leaderboardMode: "high_score",
  },
  "survey-says-daily": {
    title: "Survey Says Daily",
    subtitle:
      "Daily survey challenge - guess the top answers and submit your prediction for tomorrow",
    minPlayers: 1,
    maxPlayers: 1,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 15,
    leaderboardMode: "high_score",
    playStyle: "daily",
  },
  "password-daily": {
    title: "What's the Password? Daily",
    subtitle: "Daily puzzle where you guess the password using AI-generated clues",
    minPlayers: 1,
    maxPlayers: 1,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 10,
    leaderboardMode: "high_score",
    playStyle: "daily",
  },
  "canvas-crazy8s": {
    title: "Canvas Crazy 8s",
    subtitle:
      "Crazy 8s built with the Canvas engine, demonstrating object-oriented game design with spatial positioning.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 15,
    leaderboardMode: "competitive",
  },
  "canvas-clown-car": {
    title: "Canvas Clown Car",
    subtitle:
      "A press-your-luck card game where players flip cards trying to reach exactly 7 without going over. Built with the Canvas engine.",
    minPlayers: 2,
    maxPlayers: 4,
    coverImageUrl: "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/placeholder.webp",
    remixable: true,
    estimatedDurationMinutes: 10,
    leaderboardMode: "competitive",
  },
};

function toGameRow(
  slug: string,
  data: (typeof GAME_DATA_MAP)[string],
  ownerUserId: string,
  rulebook: string,
  extra?: Record<string, unknown>,
) {
  return {
    slug,
    title: data.title,
    subtitle: data.subtitle,
    coverImageUrl: data.coverImageUrl,
    remixable: data.remixable,
    estimatedDurationMinutes: data.estimatedDurationMinutes,
    manifest: JSON.stringify({
      name: data.title,
      minPlayers: data.minPlayers,
      maxPlayers: data.maxPlayers,
      leaderboardMode: data.leaderboardMode,
      playStyle: data.playStyle ?? "standard",
    }),
    rulebook,
    owner_user_id: ownerUserId,
    ...extra,
  };
}

export async function seed(db: Kysely<any>): Promise<void> {
  // Get the test user's ID to use as owner
  const testUser = await db
    .selectFrom("user")
    .select("id")
    .where("email", "=", "test@fifthdoor.com")
    .executeTakeFirst();

  if (!testUser) {
    throw new Error("Test user not found. Make sure 000_test_user.ts seed runs first.");
  }

  // Read rulebook content for each game
  const crazy8sRulebook = await readRulebook("crazy8s");
  const thirtyOneRulebook = await readRulebook("thirtyone");
  const ycahRulebook = await readRulebook("ycombinator-against-humanity");
  const concentrationRulebook = await readRulebook("concentration");
  const fifthdoordleRulebook = await readRulebook("fifthdoordle");
  const loveLetterRulebook = await readRulebook("love-letter");
  const plaguePokerRulebook = await readRulebook("plague-poker");
  const clownCarRulebook = await readRulebook("clown-car");
  const monsterClashRulebook = await readRulebook("monster-clash");
  const wallStreetBetsRulebook = await readRulebook("wall-street-bets");
  const apprenticesApprenticeRulebook = await readRulebook("apprentices-apprentice");
  const wordsmithArenaRulebook = await readRulebook("wordsmith-arena");
  const surveySaysRulebook = await readRulebook("survey-says");
  const passwordDailyRulebook = await readRulebook("password-daily");
  const surveySaysDailyRulebook = await readRulebook("survey-says-daily");

  const uid = testUser.id;

  await db
    .insertInto("games")
    .values([
      toGameRow("crazy8s", GAME_DATA_MAP.crazy8s, uid, crazy8sRulebook || ""),
      toGameRow("thirtyone", GAME_DATA_MAP.thirtyone, uid, thirtyOneRulebook || ""),
      toGameRow("instant-win", GAME_DATA_MAP["instant-win"], uid, ""),
      toGameRow(
        "ycombinator-against-humanity",
        GAME_DATA_MAP["ycombinator-against-humanity"],
        uid,
        ycahRulebook || "",
      ),
      toGameRow("concentration", GAME_DATA_MAP.concentration, uid, concentrationRulebook || ""),
      toGameRow("fifthdoordle", GAME_DATA_MAP.fifthdoordle, uid, fifthdoordleRulebook || ""),
      toGameRow("love-letter", GAME_DATA_MAP["love-letter"], uid, loveLetterRulebook || ""),
      toGameRow("plague-poker", GAME_DATA_MAP["plague-poker"], uid, plaguePokerRulebook || ""),
      toGameRow("clown-car", GAME_DATA_MAP["clown-car"], uid, clownCarRulebook || ""),
      toGameRow("monster-clash", GAME_DATA_MAP["monster-clash"], uid, monsterClashRulebook || ""),
      toGameRow(
        "wall-street-bets",
        GAME_DATA_MAP["wall-street-bets"],
        uid,
        wallStreetBetsRulebook || "",
      ),
      toGameRow(
        "apprentices-apprentice",
        GAME_DATA_MAP["apprentices-apprentice"],
        uid,
        apprenticesApprenticeRulebook || "",
      ),
      toGameRow(
        "wordsmith-arena",
        GAME_DATA_MAP["wordsmith-arena"],
        uid,
        wordsmithArenaRulebook || "",
      ),
      toGameRow("survey-says", GAME_DATA_MAP["survey-says"], uid, surveySaysRulebook || ""),
      toGameRow(
        "survey-says-daily",
        GAME_DATA_MAP["survey-says-daily"],
        uid,
        surveySaysDailyRulebook || "",
        {
          persistence_tables: {
            questions: {
              tableName: "game_surveysaysdaily_questions",
              columns: [
                { name: "id", type: "serial", primaryKey: true },
                { name: "date", type: "text", required: true },
                { name: "question", type: "text", required: true },
                {
                  name: "answers",
                  type: "jsonb",
                  required: true,
                  example: [
                    { rank: 1, text: "Swimming", points: 40 },
                    { rank: 2, text: "Sunbathing", points: 25 },
                    { rank: 3, text: "Building sandcastles", points: 15 },
                    { rank: 4, text: "Playing volleyball", points: 10 },
                    { rank: 5, text: "Reading", points: 6 },
                    { rank: 6, text: "Walking", points: 4 },
                  ],
                },
              ],
              displayName: "Questions",
              description: "Daily questions with answers",
            },
            submissions: {
              tableName: "game_surveysaysdaily_submissions",
              columns: [
                { name: "id", type: "serial", primaryKey: true },
                { name: "playerId", type: "text", required: true },
                { name: "answerText", type: "text", required: true },
                { name: "questionId", type: "integer", required: true },
              ],
              displayName: "Player Submissions",
            },
          },
        },
      ),
      toGameRow(
        "password-daily",
        GAME_DATA_MAP["password-daily"],
        uid,
        passwordDailyRulebook || "",
        {
          persistence_tables: {
            passwords: {
              tableName: "game_passworddaily_passwords",
              columns: [
                { name: "id", type: "serial", primaryKey: true },
                { name: "date", type: "text", required: true },
                { name: "passwordWord", type: "text", required: true, example: "MOUNTAIN" },
              ],
              displayName: "Passwords",
              description: "Daily password words",
            },
          },
        },
      ),
      toGameRow("canvas-crazy8s", GAME_DATA_MAP["canvas-crazy8s"], uid, crazy8sRulebook || ""),
      toGameRow("canvas-clown-car", GAME_DATA_MAP["canvas-clown-car"], uid, clownCarRulebook || ""),
    ])
    .onConflict((oc) => oc.column("slug").doNothing())
    .execute();
}
