import type { Kysely } from "kysely";
import { createConversationPublicId } from "../src/conversationPublicId";

/**
 * Seed a builder session and Season 1 content for 10-Track Trials.
 *
 * The game doesn't have a real generation session (it was added directly as a
 * seeded game), so we create a builder conversation so MCP tools that resolve
 * content by sessionId can find it. Content is marked as seeded so
 * resetPlayData restores it.
 *
 * Env overrides:
 *   TEST_USER_EMAIL — defaults to test@fifthdoor.com
 *   SEASON_START_DATE — YYYY-MM-DD, defaults to two days before run (rounds 1-3 unlocked)
 */

const GAME_SLUG = "loom-10-track-trials";
const SEASON_ID = "season_1";

const ROUNDS = [
  {
    round: 1,
    theme: "First Light",
    prompt:
      "Write about a moment of new beginnings — a dawn, a first step, a first kiss. What does it feel like to start again?",
  },
  {
    round: 2,
    theme: "Hometown",
    prompt:
      "Write about the place you come from. What it gave you, what it took, and why it still finds you.",
  },
  {
    round: 3,
    theme: "Late Nights",
    prompt:
      "Capture the feeling of being awake when everyone else is asleep. Quiet streets, loud thoughts.",
  },
  {
    round: 4,
    theme: "Letters Unsent",
    prompt:
      "Write this song as a letter you never delivered. Be specific about who it's for and what you wish you'd said.",
  },
  {
    round: 5,
    theme: "Summer Heat",
    prompt:
      "Bottle a summer memory — heat, laughter, freedom, the tension right before something breaks.",
  },
  {
    round: 6,
    theme: "The One That Got Away",
    prompt:
      "Write about someone — or something — you lost before you were ready. Don't dodge the ache.",
  },
  {
    round: 7,
    theme: "Small Town Noise",
    prompt: "Tell a story about rumors, gossip, or what people whisper when you leave the room.",
  },
  {
    round: 8,
    theme: "Bad Habits",
    prompt: "A song about the things you know you should quit. Be honest, not preachy.",
  },
  {
    round: 9,
    theme: "Ghost Town",
    prompt:
      "Write about absence — an empty room, a silent phone, a place that isn't yours anymore.",
  },
  {
    round: 10,
    theme: "Last Call",
    prompt: "Write a closing song. The end of something. Say goodbye the way you mean it.",
  },
];

async function upsertContent(
  db: Kysely<any>,
  params: { gameId: number; contentType: string; key: string | null; content: unknown },
): Promise<void> {
  const jsonContent = JSON.stringify(params.content);

  let existingQuery = db
    .selectFrom("loomGameContent")
    .select("id")
    .where("gameId", "=", params.gameId)
    .where("contentType", "=", params.contentType)
    .where("playerId", "is", null);
  existingQuery =
    params.key === null
      ? existingQuery.where("key", "is", null)
      : existingQuery.where("key", "=", params.key);

  const existing = await existingQuery.executeTakeFirst();

  if (existing) {
    await db
      .updateTable("loomGameContent")
      .set({ content: jsonContent, seededContent: jsonContent })
      .where("id", "=", existing.id)
      .execute();
  } else {
    await db
      .insertInto("loomGameContent")
      .values({
        gameId: params.gameId,
        contentType: params.contentType,
        key: params.key,
        playerId: null,
        content: jsonContent,
        seededContent: jsonContent,
      })
      .execute();
  }
}

export async function seed(db: Kysely<any>): Promise<void> {
  console.log("🎤 Seeding 10-Track Trials session + Season 1...");

  const testEmail = process.env.TEST_USER_EMAIL || "test@fifthdoor.com";
  const user = await db
    .selectFrom("user")
    .select("id")
    .where("email", "=", testEmail)
    .executeTakeFirst();

  if (!user) {
    console.log(`  ⚠️  User ${testEmail} not found, skipping`);
    return;
  }

  const game = await db
    .selectFrom("games")
    .select(["id", "title"])
    .where("slug", "=", GAME_SLUG)
    .executeTakeFirst();

  if (!game) {
    console.log(`  ⚠️  Game ${GAME_SLUG} not found, skipping`);
    return;
  }

  const existingSession = await db
    .selectFrom("conversations")
    .select(["id", "publicId"])
    .where("gameId", "=", game.id)
    .where("type", "=", "builder")
    .orderBy("createdAt", "desc")
    .executeTakeFirst();

  let sessionPublicId: string;
  if (existingSession) {
    sessionPublicId = existingSession.publicId;
    console.log(`  ⏭️  Builder session exists: ${sessionPublicId}`);
  } else {
    const conversation = await db
      .insertInto("conversations")
      .values({
        gameId: game.id,
        content: "",
        publicId: createConversationPublicId(),
        status: "active",
        type: "builder",
        metadata: {
          engine: "loom",
          mode: "agent-chat",
          modelKey: "CLAUDE_4_5_OPUS",
          effort: "low",
          disableThinking: false,
          devMode: false,
          userId: user.id,
        },
      })
      .returning(["publicId"])
      .executeTakeFirstOrThrow();
    sessionPublicId = conversation.publicId;
    console.log(`  ✅ Created builder session: ${sessionPublicId}`);
  }

  const twoDaysAgo = new Date();
  twoDaysAgo.setUTCDate(twoDaysAgo.getUTCDate() - 2);
  const startDate = process.env.SEASON_START_DATE || twoDaysAgo.toISOString().slice(0, 10);

  await upsertContent(db, {
    gameId: game.id,
    contentType: "activeSeason",
    key: null,
    content: { seasonId: SEASON_ID },
  });

  await upsertContent(db, {
    gameId: game.id,
    contentType: "season",
    key: SEASON_ID,
    content: {
      seasonNumber: 1,
      seasonName: "Season 1: Debut",
      startDate,
      rounds: ROUNDS,
    },
  });

  console.log(
    `  ✅ Seeded activeSeason + ${SEASON_ID} (${ROUNDS.length} rounds, startDate=${startDate})`,
  );
  console.log("🎤 10-Track Trials seeding complete!");
}
