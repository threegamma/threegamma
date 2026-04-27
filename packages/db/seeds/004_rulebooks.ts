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
  const heartsRulebook = await readRulebook("hearts");
  const bridgeRulebook = await readRulebook("bridge");
  const concentrationRulebook = await readRulebook("concentration");
  const fifthdoordleRulebook = await readRulebook("fifthdoordle");
  const loveLetterRulebook = await readRulebook("love-letter");
  const plaguePokerRulebook = await readRulebook("plague-poker");
  const clownCarRulebook = await readRulebook("clown-car");
  const monsterClashRulebook = await readRulebook("monster-clash");
  const wordsmithArenaRulebook = await readRulebook("wordsmith-arena");

  // Create rulebooks that can be remixed
  const rulebooksToCreate = [
    {
      name: "Crazy 8s",
      content: crazy8sRulebook || "",
      ownerUserId: testUser.id,
    },
    {
      name: "31 (Thirty-One)",
      content: thirtyOneRulebook || "",
      ownerUserId: testUser.id,
    },
    {
      name: "Hearts",
      content: heartsRulebook || "",
      ownerUserId: testUser.id,
    },
    {
      name: "Bridge",
      content: bridgeRulebook || "",
      ownerUserId: testUser.id,
    },
    {
      name: "Concentration",
      content: concentrationRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "FifthDoorDle",
      content: fifthdoordleRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "Love Letter",
      content: loveLetterRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "Plague Poker",
      content: plaguePokerRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "Clown Car",
      content: clownCarRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "Monster Clash",
      content: monsterClashRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
    {
      name: "Wordsmith Arena",
      content: wordsmithArenaRulebook || "",
      remixable: true,
      ownerUserId: testUser.id,
    },
  ];

  for (const rulebook of rulebooksToCreate) {
    if (rulebook.content) {
      await db
        .insertInto("rulebooks")
        .values(rulebook)
        .onConflict((oc) => oc.doNothing())
        .execute();

      console.log(`✅ Seeded rulebook: ${rulebook.name}`);
    } else {
      console.warn(`⚠️ Skipping rulebook ${rulebook.name} - no content found`);
    }
  }
}
