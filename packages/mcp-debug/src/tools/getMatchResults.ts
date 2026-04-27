import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

export function registerGetMatchResults(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_match_results",
    {
      description:
        "Get results for a match (outcomes, scores, placements per player). Use after a match is completed.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        matchId: z.number().describe("The match ID to get results for"),
        limit: z
          .number()
          .min(1)
          .max(100)
          .optional()
          .describe("Max number of result rows to return (default: all)."),
        isBot: z
          .boolean()
          .optional()
          .describe(
            "Filter to bot players only (true) or human players only (false). Omit for all.",
          ),
        gameId: z
          .number()
          .optional()
          .describe("If provided, match must belong to this game; otherwise an error is returned."),
      },
    },
    async ({ env, matchId, limit, isBot, gameId }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const match = await database
        .selectFrom("matches")
        .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
        .select(["matches.id", "gameVersions.gameId"])
        .where("matches.id", "=", matchId)
        .executeTakeFirst();

      if (!match) {
        return textResponse(`Match ${matchId} not found in ${env}`);
      }

      if (gameId !== undefined && match.gameId !== gameId) {
        return textResponse(
          `Match ${matchId} belongs to game ${match.gameId}, not ${gameId}. Refusing to return results.`,
        );
      }

      let query = database
        .selectFrom("matchResults")
        .selectAll()
        .where("matchId", "=", matchId)
        .orderBy("playerSlot", "asc");

      if (isBot !== undefined) {
        query = query.where("isBot", "=", isBot);
      }
      if (limit !== undefined) {
        query = query.limit(limit);
      }

      const results = await query.execute();

      const result = {
        environment: env,
        matchId,
        filters: { isBot: isBot ?? null, gameId: gameId ?? null },
        count: results.length,
        results: results.map((r) => ({
          playerSlot: r.playerSlot,
          userId: r.userId,
          isBot: r.isBot,
          outcome: r.outcome,
          score: r.score,
          placement: r.placement,
          gameTimerAccumulated: r.gameTimerAccumulated,
          metadata: r.metadata,
          createdAt: r.createdAt,
        })),
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
