import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

export function registerGetMatchSnapshots(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_match_snapshots",
    {
      description:
        "Get intermediate game states (snapshots) for a match. Returns snapshots in chronological order. Use limit and trigger to narrow results.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        matchId: z.number().describe("The match ID to get snapshots for"),
        limit: z
          .number()
          .min(1)
          .max(200)
          .optional()
          .describe(
            "Max number of snapshots to return (default 50). Chronological order (oldest first).",
          ),
        trigger: z
          .string()
          .optional()
          .describe("Filter by trigger (e.g. game_started, player_action, manual_update, revert)."),
        gameId: z
          .number()
          .optional()
          .describe("If provided, match must belong to this game; otherwise an error is returned."),
      },
    },
    async ({ env, matchId, limit = 50, trigger, gameId }) => {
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
          `Match ${matchId} belongs to game ${match.gameId}, not ${gameId}. Refusing to return snapshots.`,
        );
      }

      let query = database
        .selectFrom("gameSnapshots")
        .select(["id", "playerId", "trigger", "snapshotData", "metadata", "createdAt"])
        .where("matchId", "=", matchId)
        .orderBy("createdAt", "asc")
        .limit(limit);

      if (trigger !== undefined && trigger !== "") {
        query = query.where("trigger", "=", trigger);
      }

      const snapshots = await query.execute();

      const result = {
        environment: env,
        matchId,
        filters: { trigger: trigger ?? null, gameId: gameId ?? null },
        snapshotCount: snapshots.length,
        snapshots: snapshots.map((s) => ({
          id: s.id,
          playerId: s.playerId,
          trigger: s.trigger,
          snapshotData: s.snapshotData,
          metadata: s.metadata,
          createdAt: s.createdAt,
        })),
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
