import { LoomGameContentRepository } from "@fifth-door/db/repositories";
import { LoomCompiler } from "@fifth-door/loom/compiler";
import type {
  DenoTestGameRunner,
  GameObservation,
} from "@fifth-door/loom/runtime/DenoTestGameRunner";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, resolveGameVersion, textResponse } from "./shared.js";

const actionDataSchema = z.union([
  z.record(z.string(), z.unknown()),
  z.string(),
  z.number(),
  z.array(z.unknown()),
  z.boolean(),
]);

const compiler = new LoomCompiler();

function formatObservation(observation: GameObservation, prefix?: string): string {
  const lines = [
    prefix,
    `Phase: ${observation.phase}`,
    `Complete: ${observation.complete}`,
    observation.results ? `Results: ${JSON.stringify(observation.results)}` : "",
    "",
    "State:",
    JSON.stringify(observation.state, null, 2),
  ];
  return lines.filter((line) => line !== undefined && line !== "").join("\n");
}

export function registerRunGame(
  server: McpServer,
  dbManager: DatabaseManager,
  getRunner: () => Promise<DenoTestGameRunner>,
) {
  let runner: DenoTestGameRunner | null = null;

  function requireSession(gameSessionId: string) {
    if (!runner?.hasSession(gameSessionId)) {
      return textResponse(`Game session ${gameSessionId} not found. Start one first.`);
    }
    return null;
  }

  server.registerTool(
    "compile_game",
    {
      description:
        "Compile a game from the database and check for errors. Does not run the game, just verifies it compiles. Use this to check if a game has syntax/type errors.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        sessionId: z
          .string()
          .optional()
          .describe("Session public ID - will fetch latest version for the linked game"),
        gameId: z.number().optional().describe("Game ID - will fetch latest version"),
        versionId: z.number().optional().describe("Specific version ID to compile"),
      },
    },
    async ({ env, sessionId, gameId, versionId }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const resolved = await resolveGameVersion(database, { sessionId, gameId, versionId }, env);
      if (isErrorResponse(resolved)) return resolved;

      try {
        await compiler.compile({ files: resolved.files });
        return textResponse(
          `Game compiles successfully (version ${resolved.version}, ${Object.keys(resolved.files).length} files)`,
        );
      } catch (error) {
        return textResponse(
          `Compilation failed:\n\n${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  );

  server.registerTool(
    "start_game_session",
    {
      description:
        "Start a game session for testing/debugging. Compiles the game and creates an interactive session where you can observe state, take actions, and debug. Requires Deno to be installed.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        sessionId: z.string().optional().describe("Session public ID to get game from"),
        gameId: z.number().optional().describe("Game ID"),
        versionId: z.number().optional().describe("Specific version ID"),
        playerCount: z.number().optional().describe("Number of players (default: 2)"),
      },
    },
    async ({ env, sessionId, gameId, versionId, playerCount = 2 }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const resolved = await resolveGameVersion(database, { sessionId, gameId, versionId }, env);
      if (isErrorResponse(resolved)) return resolved;

      const players = Array.from({ length: playerCount }, (_, i) => ({
        id: i + 1,
        username: `Player${i + 1}`,
      }));

      const contentRepository = new LoomGameContentRepository(database);
      const contentRows = await contentRepository.listAll(resolved.gameId);

      try {
        runner = await getRunner();
        runner.destroyAll();
        const { sessionId: gameSessionId, observation } = await runner.createSession(
          resolved.files,
          players,
          {
            contentData: {
              rows: contentRows.map((r) => ({
                contentType: r.contentType,
                key: r.key,
                data: r.content,
              })),
            },
          },
        );

        return textResponse(
          [
            `Game session started: ${gameSessionId}`,
            "",
            `Players: ${players.map((p) => p.username).join(", ")}`,
            `Phase: ${observation.phase}`,
            "",
            "Use observe_game_session, game_action, or game_input to interact.",
            "",
            "Initial state:",
            JSON.stringify(observation.state, null, 2),
          ].join("\n"),
        );
      } catch (error) {
        return textResponse(
          `Failed to start game: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  );

  server.registerTool(
    "observe_game_session",
    {
      description: "Observe the current state of a game session for a specific player.",
      inputSchema: {
        gameSessionId: z.string().describe("Game session ID from start_game_session"),
        playerId: z.number().describe("Player ID to observe as"),
      },
    },
    async ({ gameSessionId, playerId }) => {
      const sessionError = requireSession(gameSessionId);
      if (sessionError) return sessionError;

      try {
        const observation = await runner!.observe(gameSessionId, playerId);
        return textResponse(formatObservation(observation));
      } catch (error) {
        return textResponse(`Error: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
  );

  server.registerTool(
    "game_action",
    {
      description:
        "Take an action in a game session. Use observe_game_session first to see available actions.",
      inputSchema: {
        gameSessionId: z.string().describe("Game session ID"),
        playerId: z.number().describe("Player taking the action"),
        action: z
          .object({
            name: z.string().describe("Action name (from getActions in the observation)"),
            data: actionDataSchema.optional().describe("Action data payload"),
          })
          .describe("The action to take, matching GameAction from the SDK"),
      },
    },
    async ({ gameSessionId, playerId, action }) => {
      const sessionError = requireSession(gameSessionId);
      if (sessionError) return sessionError;

      try {
        const observation = await runner!.takeAction(gameSessionId, playerId, action);
        return textResponse(formatObservation(observation, `Action "${action.name}" executed`));
      } catch (error) {
        return textResponse(
          `Action failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  );

  server.registerTool(
    "game_input",
    {
      description: "Submit an input value in a game session (text input, number input, etc).",
      inputSchema: {
        gameSessionId: z.string().describe("Game session ID"),
        playerId: z.number().describe("Player submitting the input"),
        inputId: z.string().describe("Input ID"),
        value: z.union([z.string(), z.number()]).describe("Value to submit"),
      },
    },
    async ({ gameSessionId, playerId, inputId, value }) => {
      const sessionError = requireSession(gameSessionId);
      if (sessionError) return sessionError;

      try {
        const observation = await runner!.takeAction(gameSessionId, playerId, {
          name: inputId,
          data: value,
        });
        return textResponse(
          formatObservation(observation, `Input "${inputId}" submitted with value "${value}"`),
        );
      } catch (error) {
        return textResponse(
          `Input failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    },
  );

  server.registerTool(
    "end_game_session",
    {
      description: "End a game session and free resources.",
      inputSchema: {
        gameSessionId: z.string().describe("Game session ID to end"),
      },
    },
    async ({ gameSessionId }) => {
      const sessionError = requireSession(gameSessionId);
      if (sessionError) return sessionError;

      runner!.destroySession(gameSessionId);
      return textResponse(`Game session ${gameSessionId} ended.`);
    },
  );
}
