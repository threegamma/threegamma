import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, resolveSessionId, textResponse } from "./shared.js";

export function registerGetGameContent(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_game_content",
    {
      description:
        "Get content stored for a game (daily puzzles, question banks, etc). " +
        "Useful for checking if content was seeded correctly. " +
        "Can look up by gameId or sessionId. " +
        "Filter by contentType, key, or playerId for specific lookups.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        gameId: z.number().optional().describe("Game ID to fetch content for"),
        sessionId: z
          .string()
          .optional()
          .describe("Session public ID - will fetch content for the linked game"),
        contentType: z
          .string()
          .optional()
          .describe("Filter by content type (e.g., 'puzzle', 'questions')"),
        key: z.string().optional().describe("Filter by key (e.g., '2026-01-27' for daily content)"),
        playerId: z
          .string()
          .optional()
          .describe(
            "Filter by player ID for player-specific content. If omitted, only game-level content is returned.",
          ),
      },
    },
    async ({ env, gameId, sessionId, contentType, key, playerId }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      // Resolve sessionId to gameId if needed
      let resolvedGameId = gameId;
      if (!resolvedGameId && sessionId) {
        const result = await resolveSessionId(database, sessionId, env);
        if (isErrorResponse(result)) return result;

        if (!result.gameId) {
          return textResponse(`Session ${sessionId} is not linked to a game in ${env}`);
        }
        resolvedGameId = result.gameId;
      }

      if (!resolvedGameId) {
        return textResponse("Must provide either gameId or sessionId");
      }

      // Get game info for header
      const game = await database
        .selectFrom("games")
        .select(["title", "slug"])
        .where("id", "=", resolvedGameId)
        .executeTakeFirst();

      if (!game) {
        return textResponse(`Game ${resolvedGameId} not found in ${env}`);
      }

      // Query content
      let query = database
        .selectFrom("loomGameContent")
        .selectAll()
        .where("gameId", "=", resolvedGameId);

      // Player content filter
      if (playerId) {
        query = query.where("playerId", "=", playerId);
      } else {
        query = query.where("playerId", "is", null);
      }

      if (contentType) {
        query = query.where("contentType", "=", contentType);
      }

      if (key) {
        query = query.where("key", "=", key);
      }

      const rows = await query.orderBy("contentType", "asc").orderBy("key", "asc").execute();

      if (rows.length === 0) {
        const filters: string[] = [];
        if (contentType) filters.push(`type="${contentType}"`);
        if (key) filters.push(`key="${key}"`);
        if (playerId) filters.push(`playerId="${playerId}"`);
        const filterInfo = filters.length > 0 ? ` (${filters.join(", ")})` : "";
        return textResponse(
          `No content found${filterInfo} for game "${game.title}" (${game.slug}) in ${env}`,
        );
      }

      // Format output
      const header = [
        `Environment: ${env}`,
        `Game: ${game.title} (${game.slug})`,
        `Game ID: ${resolvedGameId}`,
        playerId ? `Player: ${playerId}` : null,
        `Content items: ${rows.length}`,
        "=".repeat(60),
        "",
      ]
        .filter(Boolean)
        .join("\n");

      const contentItems = rows.map((row) => {
        const keyInfo = row.key ? ` [key: ${row.key}]` : "";
        const playerInfo = row.playerId ? ` [player: ${row.playerId}]` : "";
        const contentPreview = JSON.stringify(row.content, null, 2);
        const truncated =
          contentPreview.length > 500
            ? `${contentPreview.slice(0, 500)}\n...(truncated)`
            : contentPreview;

        return [
          `### ${row.contentType}${keyInfo}${playerInfo}`,
          `ID: ${row.id} | Created: ${row.createdAt}`,
          "```json",
          truncated,
          "```",
        ].join("\n");
      });

      return textResponse(header + contentItems.join("\n\n"));
    },
  );
}
