import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { GameDescription } from "@fifth-door/schemas";
import type { Kysely } from "kysely";

const LOOM_SLUG_PREFIX = "loom-";

interface GameManifest {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  description?: GameDescription;
  leaderboardMode?: string;
  playStyle?: "standard" | "daily";
}

interface DiscoveredGame {
  slug: string;
  manifest: GameManifest;
}

const EXCLUDED_DIRS = new Set(["node_modules", "dist", "__tests__", "assets"]);
const EXCLUDED_GAME_SLUGS = new Set(["instant-win", "reddit-says"]);

function getGamesDir(): string {
  let current = __dirname;
  for (let i = 0; i < 10; i++) {
    const loomPath = path.join(current, "packages", "loom", "src", "games");
    try {
      if (require("node:fs").existsSync(loomPath)) {
        return loomPath;
      }
    } catch {
      // continue
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error("Could not find loom games directory");
}

async function discoverGames(): Promise<DiscoveredGame[]> {
  const gamesDir = getGamesDir();
  const entries = await fs.readdir(gamesDir, { withFileTypes: true });
  const games: DiscoveredGame[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (EXCLUDED_DIRS.has(entry.name)) continue;

    const indexPath = path.join(gamesDir, entry.name, "index.ts");
    try {
      await fs.access(indexPath);
      const module = await import(`file://${indexPath}`);
      const game = extractGame(module);
      if (game) {
        games.push({ slug: entry.name, manifest: game.manifest });
      }
    } catch {
      // No index.ts or failed to load
    }
  }

  return games.sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
}

function extractGame(
  module: Record<string, unknown>,
): { manifest: GameManifest; runtime: unknown } | null {
  const candidates = ["default", "gameConfig", "game", "config"];
  for (const name of candidates) {
    if (module[name] && isGame(module[name])) {
      return module[name] as { manifest: GameManifest; runtime: unknown };
    }
  }
  for (const value of Object.values(module)) {
    if (isGame(value)) {
      return value as { manifest: GameManifest; runtime: unknown };
    }
  }
  return null;
}

function isGame(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (obj.manifest && obj.runtime) {
    const manifest = obj.manifest as Record<string, unknown>;
    const runtime = obj.runtime as Record<string, unknown>;
    return (
      typeof manifest.name === "string" &&
      typeof runtime.phases === "object" &&
      typeof runtime.initialPhase === "string" &&
      typeof runtime.setup === "function"
    );
  }
  return false;
}

function toGameRow(game: DiscoveredGame, ownerUserId: string) {
  const { slug, manifest } = game;
  const description = manifest.description ?? {
    overview: "",
    goal: "",
    gameplay: [],
    end: "",
  };

  return {
    slug: `loom-${slug}`,
    title: manifest.name,
    subtitle: description.overview,
    estimatedDurationMinutes: null,
    rulebook: "",
    ownerUserId,
    remixable: !EXCLUDED_GAME_SLUGS.has(slug),
    evaluation: false,
    manifest: JSON.stringify({
      name: manifest.name,
      minPlayers: manifest.minPlayers,
      maxPlayers: manifest.maxPlayers,
      leaderboardMode: manifest.leaderboardMode ?? "none",
      playStyle: manifest.playStyle ?? "standard",
      description,
    }),
  };
}

export async function seed(db: Kysely<any>): Promise<void> {
  console.log("🎮 Seeding Loom games...");

  const testUser = await db
    .selectFrom("user")
    .select("id")
    .where("email", "=", "test@fifthdoor.com")
    .executeTakeFirst();

  if (!testUser) {
    throw new Error("Test user not found. Make sure 000_test_user.ts seed runs first.");
  }

  const games = await discoverGames();
  console.log(`  Found ${games.length} example games`);

  for (const game of games) {
    const slug = `${LOOM_SLUG_PREFIX}${game.slug}`;

    const existing = await db
      .selectFrom("games")
      .select("id")
      .where("slug", "=", slug)
      .executeTakeFirst();

    if (existing) {
      console.log(`  ⏭️  Skipping ${slug} (already exists)`);
      continue;
    }

    const insertedGame = await db
      .insertInto("games")
      .values(toGameRow(game, testUser.id))
      .returning(["id"])
      .executeTakeFirstOrThrow();

    await db
      .insertInto("gameVersions")
      .values({
        gameId: insertedGame.id,
        version: 1,
        engine: "loom",
        isActive: true,
        seeded: true,
        files: null,
      })
      .execute();

    const insertedVersion = await db
      .selectFrom("gameVersions")
      .select("id")
      .where("gameId", "=", insertedGame.id)
      .where("version", "=", 1)
      .executeTakeFirst();

    if (insertedVersion) {
      await db
        .updateTable("games")
        .set({ publishedGameVersionId: insertedVersion.id })
        .where("id", "=", insertedGame.id)
        .execute();
    }

    console.log(`  ✅ Created ${slug} (id: ${insertedGame.id})`);
  }

  console.log("🎮 Loom games seeding complete!");
}
