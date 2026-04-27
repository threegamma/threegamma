import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

const MATCH_STATUSES = ["active", "waiting", "completed"] as const;

export function registerLookupMatch(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "lookup_match",
    {
      description:
        "Get match details by ID, or list recent matches. With matchId returns one match (optionally with full gameState). Without matchId returns the most recent matches, optionally filtered by game or status.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        matchId: z
          .number()
          .optional()
          .describe("Match ID for a single match. Omit to list recent matches."),
        limit: z
          .number()
          .min(1)
          .max(50)
          .optional()
          .describe(
            "When listing recent matches, max number to return (default 10). Ignored when matchId is set.",
          ),
        gameId: z
          .number()
          .optional()
          .describe(
            "When listing recent matches: filter to this game. When looking up one match: match must belong to this game or an error is returned.",
          ),
        status: z
          .enum(MATCH_STATUSES)
          .optional()
          .describe("When listing recent matches, filter by status (active, waiting, completed)."),
        includeState: z
          .boolean()
          .optional()
          .describe("When looking up a single match, include full gameState in the response."),
      },
    },
    async ({ env, matchId, limit = 10, gameId, status, includeState }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      if (matchId !== undefined) {
        const match = await database
          .selectFrom("matches")
          .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
          .innerJoin("games", "gameVersions.gameId", "games.id")
          .select([
            "matches.id",
            "matches.gameVersionId",
            "matches.status",
            "matches.playerCount",
            "matches.gameState",
            "matches.createdAt",
            "matches.updatedAt",
            "matches.completedAt",
            "games.id as gameId",
            "games.title as gameTitle",
            "games.slug as gameSlug",
            "gameVersions.version as gameVersion",
            "gameVersions.engine as gameEngine",
          ])
          .where("matches.id", "=", matchId)
          .executeTakeFirst();

        if (!match) {
          return textResponse(`Match ${matchId} not found in ${env}`);
        }

        if (gameId !== undefined && match.gameId !== gameId) {
          return textResponse(
            `Match ${matchId} belongs to game ${match.gameId}, not ${gameId}. Refusing to return match.`,
          );
        }

        const lobby = await database
          .selectFrom("lobbies")
          .select(["id", "name", "creatorUserId", "status"])
          .where("matchId", "=", matchId)
          .executeTakeFirst();

        const result: Record<string, unknown> = {
          environment: env,
          match: {
            id: match.id,
            gameVersionId: match.gameVersionId,
            status: match.status,
            playerCount: match.playerCount,
            createdAt: match.createdAt,
            updatedAt: match.updatedAt,
            completedAt: match.completedAt,
            game: {
              id: match.gameId,
              title: match.gameTitle,
              slug: match.gameSlug,
              version: match.gameVersion,
              engine: match.gameEngine,
            },
            lobby: lobby
              ? {
                  id: lobby.id,
                  name: lobby.name,
                  creatorUserId: lobby.creatorUserId,
                  status: lobby.status,
                }
              : null,
            hasGameState: !!match.gameState,
          },
        };
        if (includeState && match.gameState) {
          result.gameState = match.gameState;
        }
        return textResponse(JSON.stringify(result, null, 2));
      }

      let query = database
        .selectFrom("matches")
        .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
        .innerJoin("games", "gameVersions.gameId", "games.id")
        .select([
          "matches.id",
          "matches.gameVersionId",
          "matches.status",
          "matches.playerCount",
          "matches.createdAt",
          "matches.updatedAt",
          "matches.completedAt",
          "games.id as gameId",
          "games.title as gameTitle",
          "games.slug as gameSlug",
          "gameVersions.version as gameVersion",
          "gameVersions.engine as gameEngine",
        ])
        .orderBy("matches.updatedAt", "desc")
        .limit(limit);

      if (gameId !== undefined) {
        query = query.where("games.id", "=", gameId);
      }
      if (status !== undefined) {
        query = query.where("matches.status", "=", status);
      }

      const matches = await query.execute();

      const result = {
        environment: env,
        filters: { gameId: gameId ?? null, status: status ?? null },
        count: matches.length,
        matches: matches.map((m) => ({
          id: m.id,
          gameVersionId: m.gameVersionId,
          status: m.status,
          playerCount: m.playerCount,
          createdAt: m.createdAt,
          updatedAt: m.updatedAt,
          completedAt: m.completedAt,
          game: {
            id: m.gameId,
            title: m.gameTitle,
            slug: m.gameSlug,
            version: m.gameVersion,
            engine: m.gameEngine,
          },
        })),
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
