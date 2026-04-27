import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as url from "node:url";
import { logger } from "@fifth-door/logger";
import type {
  Game,
  GameAction,
  GameDescription,
  GameState,
  LeaderboardMode,
  PlayStyle,
} from "../sdk";
import { ClientBundleCompiler } from "./ClientBundleCompiler";

/**
 * Metadata for an example game, extracted from its manifest.
 */
export interface ExampleGameInfo {
  slug: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  description: GameDescription | null;
  /** Whether this is a reference game (used as agent examples) vs test game */
  isReferenceGame: boolean;
  /** Leaderboard mode for the game */
  leaderboardMode: LeaderboardMode | null;
  /** Play style for the game */
  playStyle: PlayStyle | null;
  /** Asset sets declared in manifest (for prefab asset resolution) */
  assetSets: string[];
  /** Whether to show the platform victory screen on completion */
  showVictoryScreen?: boolean;
}

/**
 * Files for an example game, ready for compilation.
 * Imports have been transformed from relative to package imports.
 */
export interface ExampleGameFiles {
  slug: string;
  files: Record<string, string>;
}

/**
 * Directories to exclude from game discovery.
 */
const EXCLUDED_DIRS = new Set(["node_modules", "dist", "__tests__", "assets"]);

/**
 * Prefix for Loom game slugs in the database.
 */
const LOOM_SLUG_PREFIX = "loom-";

/**
 * Convert a database slug (loom-survey-says) to directory name (survey-says).
 */
function slugToDirectoryName(slug: string): string {
  return slug.startsWith(LOOM_SLUG_PREFIX) ? slug.slice(LOOM_SLUG_PREFIX.length) : slug;
}

/**
 * Files to exclude from game files.
 */
const EXCLUDED_FILES = new Set(["RULEBOOK.md", "AGENTS.md", "CLAUDE.md", "simulation-harness.ts"]);

/**
 * Excluded games - these are:
 * - Excluded from search index (agent can't find them)
 * - Excluded from sandbox files (agent can't see them as examples)
 * - Shown in "Test Games" section on /studio/games (not "Reference Games")
 *
 * All other games are reference games and shown to the agent.
 */
const EXCLUDED_GAME_SLUGS = new Set([
  "instant-win",
  "reddit-says",
  "knowledge-keepers",
  "building-the-nexus",
  "punch-out",
  "make-67",
  "stonk-market",
]);

/**
 * Get the path to the games directory.
 */
function getGamesDir(): string {
  const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
  return path.join(__dirname, "..", "games");
}

/**
 * Transform relative SDK imports to package imports.
 *
 * Transforms:
 * - import { X } from "../../sdk"      -> import { X } from "@fifth-door/loom"
 * - import { X } from "../../sdk/utils" -> import { X } from "@fifth-door/loom"
 * - import type { X } from "../../sdk" -> import type { X } from "@fifth-door/loom"
 *
 * Keeps local imports unchanged:
 * - import { X } from "./helpers"
 * - import { X } from "./state"
 */
function transformImports(content: string): string {
  // Match import statements with ../../sdk paths
  // Handles: import { X } from "../../sdk"
  //          import { X } from "../../sdk/utils"
  //          import type { X } from "../../sdk"
  //          import type { X } from "../../sdk/view/components"
  const importRegex =
    /(import\s+(?:type\s+)?{[^}]+}\s+from\s+["'])(?:\.\.\/)+sdk(?:\/[^"']*)?["']/g;

  return content.replace(importRegex, (_match, prefix) => {
    return `${prefix}@fifth-door/loom"`;
  });
}

/**
 * Discover all example game directories.
 * Scans the games directory for subdirectories with index.ts.
 */
async function discoverGameSlugs(): Promise<string[]> {
  const gamesDir = getGamesDir();
  const entries = await fs.readdir(gamesDir, { withFileTypes: true });
  const slugs: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (EXCLUDED_DIRS.has(entry.name)) continue;

    const indexPath = path.join(gamesDir, entry.name, "index.ts");
    try {
      await fs.access(indexPath);
      slugs.push(entry.name);
    } catch {
      // No index.ts, skip
    }
  }

  return slugs.sort();
}

function resolveGameDir(slug: string): string {
  const gamesDir = getGamesDir();
  return path.join(gamesDir, slug);
}

/**
 * Read all TypeScript files from a game directory.
 * Transforms SDK imports to package imports.
 */
async function readGameFiles(slug: string): Promise<Record<string, string>> {
  const gameDir = resolveGameDir(slug);
  const files: Record<string, string> = {};

  async function readDir(dir: string, prefix: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) {
          await readDir(fullPath, relativePath);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (
          (ext === ".ts" || ext === ".tsx" || ext === ".css") &&
          !EXCLUDED_FILES.has(entry.name)
        ) {
          const content = await fs.readFile(fullPath, "utf-8");
          files[relativePath] = ext === ".css" ? content : transformImports(content);
        }
      }
    }
  }

  await readDir(gameDir, "");
  return files;
}

/**
 * Load a game module to extract manifest information.
 * Uses dynamic import on the original source files (before transformation).
 */
async function loadGameManifest(slug: string): Promise<ExampleGameInfo | null> {
  const gameDir = resolveGameDir(slug);
  const indexPath = path.join(gameDir, "index.ts");

  try {
    const module = await import(`file://${indexPath}`);
    const game = extractGame(module);

    if (!game) {
      logger.warn("No Game found in example game module", { slug });
      return null;
    }

    const manifest = game.manifest;

    return {
      slug,
      name: manifest.name,
      minPlayers: manifest.minPlayers,
      maxPlayers: manifest.maxPlayers,
      description: manifest.description ?? null,
      isReferenceGame: !EXCLUDED_GAME_SLUGS.has(slug),
      leaderboardMode: manifest.leaderboardMode ?? null,
      playStyle: manifest.playStyle ?? null,
      assetSets: manifest.assets?.sets ?? [],
      showVictoryScreen: manifest.showVictoryScreen,
    };
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    logger.error("Failed to load example game manifest", {
      slug,
      message: err.message,
      stack: err.stack,
    });
    return null;
  }
}

/**
 * Extract Game from module exports.
 */
function extractGame(module: Record<string, unknown>): Game<GameState, GameAction> | null {
  // Check default export
  if (module.default && isGame(module.default)) {
    return module.default as Game<GameState, GameAction>;
  }

  // Check common named exports
  const candidates = ["gameConfig", "game", "config"];
  for (const name of candidates) {
    if (module[name] && isGame(module[name])) {
      return module[name] as Game<GameState, GameAction>;
    }
  }

  // Search all exports
  for (const [_key, value] of Object.entries(module)) {
    if (isGame(value)) {
      return value as Game<GameState, GameAction>;
    }
  }

  return null;
}

/**
 * Check if a value looks like a Game.
 */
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

// =============================================================================
// Static asset support for example games
// =============================================================================

const ASSET_MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

/**
 * Scan a game's assets/ directory and return slug→dataURL map.
 * Slug is derived from the filename without extension (e.g. mole.png → "mole").
 */
async function readLocalAssets(slug: string): Promise<Record<string, string>> {
  const gameDir = resolveGameDir(slug);
  const assetsDir = path.join(gameDir, "assets");
  const assets: Record<string, string> = {};

  try {
    const entries = await fs.readdir(assetsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      const mime = ASSET_MIME_TYPES[ext];
      if (!mime) continue;

      const assetSlug = path.basename(entry.name, ext);
      const data = await fs.readFile(path.join(assetsDir, entry.name));
      assets[assetSlug] = `data:${mime};base64,${data.toString("base64")}`;
    }
  } catch {
    // No assets/ directory — not an error
  }

  return assets;
}

// =============================================================================
// Public API
// =============================================================================

/**
 * List all available example games with their metadata.
 * Discovers games from the filesystem and extracts manifest info.
 */
export async function listExampleGames(): Promise<ExampleGameInfo[]> {
  const slugs = await discoverGameSlugs();
  const games: ExampleGameInfo[] = [];

  for (const slug of slugs) {
    const info = await loadGameManifest(slug);
    if (info) {
      games.push(info);
    }
  }

  // Sort: reference games first, then alphabetically
  return games.sort((a, b) => {
    if (a.isReferenceGame !== b.isReferenceGame) {
      return a.isReferenceGame ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Get files for an example game, ready for compilation.
 * Transforms SDK imports to package imports.
 *
 * @param slug - Game slug (supports both "survey-says" and "loom-survey-says" formats)
 */
export async function getExampleGameFiles(slug: string): Promise<ExampleGameFiles> {
  const slugs = await discoverGameSlugs();
  const directoryName = slugToDirectoryName(slug);

  if (!slugs.includes(directoryName)) {
    throw new Error(`Example game not found: ${slug}`);
  }

  const files = await readGameFiles(directoryName);

  const clientBundleCompiler = new ClientBundleCompiler();
  const clientBundle = await clientBundleCompiler.compile(files);
  if (clientBundle) {
    files["dist/client/index.js"] = clientBundle;
    files["dist/client/styles.css"] = await clientBundleCompiler.compileStyles(files);
  }

  return { slug, files };
}

/**
 * Check if a slug is an example game.
 *
 * @param slug - Game slug (supports both "survey-says" and "loom-survey-says" formats)
 */
export async function isExampleGame(slug: string): Promise<boolean> {
  const slugs = await discoverGameSlugs();
  const directoryName = slugToDirectoryName(slug);
  return slugs.includes(directoryName);
}

/**
 * Get static assets bundled with an example game (from its assets/ directory).
 * Returns a slug→dataURL map that can be merged into the match assetMap.
 *
 * @param slug - Game slug (supports both "survey-says" and "loom-survey-says" formats)
 */
export async function getExampleGameAssets(slug: string): Promise<Record<string, string>> {
  const directoryName = slugToDirectoryName(slug);
  return readLocalAssets(directoryName);
}

/**
 * Get the list of excluded game slugs.
 * These are excluded from search index and sandbox files.
 */
export function getExcludedGameSlugs(): string[] {
  return Array.from(EXCLUDED_GAME_SLUGS);
}
