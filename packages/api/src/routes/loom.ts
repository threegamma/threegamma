import { createHash } from "node:crypto";
import { logger } from "@fifth-door/logger";
import {
  ClientBundleCompiler,
  getExampleGameFiles,
  getLoomClientSourceHash,
  isExampleGame,
} from "@fifth-door/loom/compiler";
import type { Context } from "hono";
import { Hono } from "hono";
import { container } from "../container";
import { captureErrorToSentry } from "../lib/sentry";
import type { RequestContext } from "../types/hono";

// Client bundle endpoint — compiles react-mode game client code on demand.
// In-memory cache reduces server load while assets remain in the database.
// TODO: Move out of the database and into S3/CDN.
const clientBundleCompiler = new ClientBundleCompiler();
const clientBundleCache = new Map<string, { hash: string; body: string }>();
const clientStylesCache = new Map<string, { hash: string; body: string }>();

class GameNotFoundError extends Error {
  constructor() {
    super("Game not found");
    this.name = "GameNotFoundError";
  }
}

class NoVersionError extends Error {
  constructor() {
    super("Game version not found");
    this.name = "NoVersionError";
  }
}

/**
 * Resolve game files for a specific game version id.
 * Falls back to the filesystem for seeded/example games that have no files in the DB.
 */
async function resolveFilesByVersionId(gameVersionId: number): Promise<Record<string, string>> {
  const gameVersionRepository = container.resolve("gameVersionRepository");
  const gameRepository = container.resolve("gameRepository");

  const version = await gameVersionRepository.findById(gameVersionId);
  if (!version) throw new NoVersionError();

  const files = (version.files as Record<string, string> | null) ?? {};
  if (Object.keys(files).length > 0) {
    return files;
  }

  // Seeded/example game with no DB files — load from filesystem
  const game = await gameRepository.findById(version.gameId);
  if (!game) throw new GameNotFoundError();

  if (await isExampleGame(game.slug)) {
    const example = await getExampleGameFiles(game.slug);
    return example.files;
  }

  return {};
}

/** Resolve the game version id for a match, then load its files. */
async function resolveFilesByMatchId(matchId: number): Promise<Record<string, string>> {
  const matchRepository = container.resolve("matchRepository");
  const match = await matchRepository.findById(matchId);
  if (!match) throw new GameNotFoundError();
  return resolveFilesByVersionId(match.gameVersionId);
}

/** Resolve files for the latest active version of a game by ID. */
async function resolveFilesByGameId(gameId: number): Promise<Record<string, string>> {
  const gameVersionRepository = container.resolve("gameVersionRepository");
  const version = await gameVersionRepository.findLatestActiveByGameId(gameId);
  if (!version) throw new NoVersionError();
  return resolveFilesByVersionId(version.id);
}

/** Resolve files for the latest active version of a game by slug. */
async function resolveFilesBySlug(slug: string): Promise<Record<string, string>> {
  const gameRepository = container.resolve("gameRepository");
  const gameVersionRepository = container.resolve("gameVersionRepository");
  const game = await gameRepository.findBySlug(slug);
  if (!game) throw new GameNotFoundError();
  const version = await gameVersionRepository.findLatestActiveByGameId(game.id);
  if (!version) throw new NoVersionError();
  return resolveFilesByVersionId(version.id);
}

function createAssetHandler(config: {
  cache: Map<string, { hash: string; body: string }>;
  contentType: string;
  errorLabel: string;
  extract: (files: Record<string, string>) => Promise<string> | string;
  getHashInput?: (files: Record<string, string>) => Promise<string> | string;
  notFoundMessage?: string;
}) {
  return {
    byMatch: async (c: Context<{ Variables: RequestContext }>) => {
      const matchId = Number(c.req.param("matchId"));
      if (!Number.isFinite(matchId)) return c.text("Invalid match id", 400);
      return handleAsset(c, `match:${matchId}`, () => resolveFilesByMatchId(matchId), config);
    },
    byVersion: async (c: Context<{ Variables: RequestContext }>) => {
      const gameVersionId = Number(c.req.param("gameVersionId"));
      if (!Number.isFinite(gameVersionId)) return c.text("Invalid game version id", 400);
      return handleAsset(
        c,
        String(gameVersionId),
        () => resolveFilesByVersionId(gameVersionId),
        config,
      );
    },
    byGame: async (c: Context<{ Variables: RequestContext }>) => {
      const gameId = Number(c.req.param("gameId"));
      if (!Number.isFinite(gameId)) return c.text("Invalid game id", 400);
      return handleAsset(c, `game:${gameId}`, () => resolveFilesByGameId(gameId), config);
    },
    bySlug: async (c: Context<{ Variables: RequestContext }>) => {
      const slug = c.req.param("slug");
      if (!slug) return c.text("Invalid slug", 400);
      return handleAsset(c, `slug:${slug}`, () => resolveFilesBySlug(slug), config);
    },
  };
}

async function handleAsset(
  c: Context<{ Variables: RequestContext }>,
  cacheKey: string,
  getFiles: () => Promise<Record<string, string>>,
  config: {
    cache: Map<string, { hash: string; body: string }>;
    contentType: string;
    errorLabel: string;
    extract: (files: Record<string, string>) => Promise<string> | string;
    getHashInput?: (files: Record<string, string>) => Promise<string> | string;
    notFoundMessage?: string;
  },
) {
  try {
    const files = await getFiles();
    const hashInput = config.getHashInput
      ? await config.getHashInput(files)
      : JSON.stringify(files);
    const hash = createHash("sha256").update(hashInput).digest("hex").slice(0, 16);
    const cached = config.cache.get(cacheKey);
    if (cached && cached.hash === hash) {
      c.header("Content-Type", config.contentType);
      c.header("Cache-Control", "public, max-age=3600");
      return c.body(cached.body);
    }
    const body = await config.extract(files);
    if (!body && config.notFoundMessage) return c.text(config.notFoundMessage, 404);
    config.cache.set(cacheKey, { hash, body: body ?? "" });
    c.header("Content-Type", config.contentType);
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(body ?? "");
  } catch (error) {
    if (error instanceof GameNotFoundError || error instanceof NoVersionError) {
      return c.text(error.message, 404);
    }
    logger.error(`[${config.errorLabel}] Error for ${cacheKey}:`, error);
    captureErrorToSentry(error, { honoContext: c });
    return c.text(`Failed to load ${config.errorLabel.toLowerCase()}`, 500);
  }
}

const bundleHandlers = createAssetHandler({
  cache: clientBundleCache,
  contentType: "application/javascript",
  errorLabel: "CLIENT BUNDLE",
  notFoundMessage: "Game has no client bundle",
  extract: async (files) => {
    const prebuilt = files["dist/client/index.js"];
    if (prebuilt) return prebuilt;
    return (await clientBundleCompiler.compile(files)) ?? "";
  },
});

const stylesHandlers = createAssetHandler({
  cache: clientStylesCache,
  contentType: "text/css; charset=utf-8",
  errorLabel: "CLIENT STYLES",
  getHashInput: async (files) => JSON.stringify(files) + (await getLoomClientSourceHash()),
  extract: async (files) => {
    const prebuilt = files["dist/client/styles.css"];
    if (prebuilt) return prebuilt;
    if (!files["client/index.tsx"]) return "";
    return clientBundleCompiler.compileStyles(files);
  },
});

export const loomRoutes = new Hono<{ Variables: RequestContext }>()
  .get("/client-bundle/match/:matchId", bundleHandlers.byMatch)
  .get("/client-styles/match/:matchId", stylesHandlers.byMatch)
  .get("/client-bundle/version/:gameVersionId", bundleHandlers.byVersion)
  .get("/client-styles/version/:gameVersionId", stylesHandlers.byVersion)
  .get("/client-styles/game/:gameId", stylesHandlers.byGame)
  .get("/client-styles/slug/:slug", stylesHandlers.bySlug);
