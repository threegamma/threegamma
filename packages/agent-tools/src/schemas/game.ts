import { z } from "zod";

export const startTestGameSchema = z
  .object({
    players: z
      .array(
        z.object({
          id: z.number(),
          username: z.string(),
        }),
      )
      .describe("Players to create the game with"),
  })
  .describe(`Start a test game session for smoke testing.

Compiles the current game files and creates a test session.
Returns a sessionId for use with other game testing tools.

USE SPARINGLY - for quick smoke tests only:
- Verify the game starts without crashing
- Test one basic happy path (e.g., take a turn, play a card)
- Debug a specific issue when something isn't working

DON'T exhaustively test every rule - that's handled by QA evaluations.
If startTestGame fails because the Deno sidecar is unavailable, do not retry
the same request in a loop. Continue with compile/lint validation and proceed.`);

export const observeGameSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    playerId: z.number().describe("Player ID to observe as"),
  })
  .describe(`Get the current game state from a player's perspective.

Returns the server state, client-visible state (clientState), available actions, and game status.
Use clientState to see what a player would see. Use state for debugging server-side logic.`);

/**
 * Explicit union of valid JSON types for GameAction.data.
 * Mirrors the SDK's GameAction interface but avoids z.unknown() which
 * causes LLMs to double-encode complex values as JSON strings.
 */
export const actionDataSchema = z.union([
  z.record(z.string(), z.unknown()),
  z.string(),
  z.number(),
  z.array(z.unknown()),
  z.boolean(),
]);

export const takeActionSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    playerId: z.number().describe("Player taking the action"),
    action: z
      .object({
        name: z.string().describe("Action name"),
        data: actionDataSchema
          .optional()
          .describe(
            "Action data payload. Use the data from observeGame's actions for pre-filled actions, or provide values matching the action's input constraints.",
          ),
      })
      .describe("The action to take, matching GameAction from the SDK"),
  })
  .describe(`Take a player action in the test game.

Call observeGame to see available actions.
For actions with pre-filled data, pass that data directly.
For actions with input constraints, provide the required values.`);

export const getHistorySchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
  })
  .describe(`Get the turn history for the test game.

Returns a lightweight index of all turns (action/input name, target, player).
Use to understand what happened and select a turn to rewind to.`);

export const rewindToTurnSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    turn: z.number().describe("Turn number to rewind to"),
  })
  .describe(`Rewind the game to a previous turn.

Restores the state to what it was BEFORE that turn's action.
Use to test different paths from the same starting point.`);

export const setGameStateSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    state: z
      .record(z.string(), z.unknown())
      .describe(
        "Fields to shallow-merge into the current serialized game state. Top-level keys you omit are kept; any key you send replaces that top-level value entirely (including arrays like `grid`).",
      ),
    phase: z.string().optional().describe("Phase to set (optional)"),
  })
  .describe(`Set up a test scenario by patching serialized game state.

Shallow-merge: call \`observeGame\` first if you need the full \`state\` shape, then pass only the fields you want to change.
Nested objects are replaced entirely; only omitted top-level keys are preserved.
Optionally sets the phase stack to a single phase when \`phase\` is provided.`);

export const queueRandomSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    shuffleResult: z
      .array(z.unknown())
      .optional()
      .describe("Array to return from next shuffle call"),
    randomIntResult: z.number().optional().describe("Number to return from next randomInt call"),
    randomChoiceResult: z
      .unknown()
      .optional()
      .describe("Value to return from next randomChoice call"),
    coinFlipResult: z.boolean().optional().describe("Boolean to return from next coinFlip call"),
  })
  .describe(`Queue specific random results for deterministic testing.

When game code calls shuffle, randomInt, etc., the queued result is returned.
Use to test specific scenarios like "player draws the ace of spades".`);

export const startBuildingSchema = z
  .object({
    acknowledgment: z
      .string()
      .describe(
        "A brief, friendly message acknowledging the user's request. " +
          "For initial builds: express enthusiasm about the idea. " +
          "For edits: confirm what you're about to change. " +
          "Keep it to 1-2 sentences. Never mention code or technical details.",
      ),
  })
  .describe(`Signal that you're about to start code work.

Call this before writing, editing, or fixing any game code — both for initial generation
and for subsequent edits.`);

export const markBuiltSchema = z
  .object({
    userSummary: z
      .string()
      .describe(
        "A plain-language summary of what was built or changed, written for a non-technical user. " +
          "For initial builds: describe the game concept and key features. " +
          "For edits: describe what changed and why. " +
          "Never mention code, files, TypeScript, compilation, or framework details.",
      ),
    versionLabel: z
      .string()
      .max(40)
      .describe(
        "A short label (max 40 characters, past tense, ~7 words or fewer). " +
          'Examples: "Initial build", "Added scoring system", "Fixed turn order bug", "Changed board to blue theme". ' +
          "Be specific and descriptive, not imperative.",
      ),
  })
  .describe(`Mark the game as built and playable.

Call this when the game is in a playable state:
- Game compiles without errors
- You've tested it with startTestGame (or testing is blocked by sidecar unavailability)
- Core mechanics work correctly

Call after every round of edits, not just the initial build. The user won't see the result of updates until you do.`);

export const refreshPreviewSchema = z.object({}).describe(`Hard refresh the game preview iframe.

Call this only when your recent changes require a full preview remount to be visible
(for example, structural UI/layout updates that don't appear with incremental updates).
Do not call this after every message.`);

export const setTestDateSchema = z
  .object({
    sessionId: z.string().describe("Test session ID from startTestGame"),
    date: z.string().describe("Date in YYYY-MM-DD format"),
  })
  .describe(`Set the date for a test session.

Changes what services.date.today() returns. Use to test daily games
with specific dates or simulate passage of time in persistent games.`);

export const snapshotSchema = z.object({}).describe(`Capture a screenshot of the game.

Use this tool to visually inspect how the game looks to players.`);

// Result data schemas — success-path data shapes returned by each tool

const observationResultData = z.object({
  observation: z.unknown(),
});

export const startTestGameResultDataSchema = z.object({
  sessionId: z.string(),
  observation: z.unknown(),
});

export const observeGameResultDataSchema = observationResultData;
export const takeActionResultDataSchema = observationResultData;
export const rewindToTurnResultDataSchema = observationResultData;
export const setGameStateResultDataSchema = observationResultData;

export const getHistoryResultDataSchema = z.object({
  history: z.unknown(),
});

export const queueRandomResultDataSchema = z.object({
  queued: z.array(z.string()),
});

export const startBuildingResultDataSchema = z.object({
  acknowledgment: z.string(),
  spec: z.string().optional(),
});

export const markBuiltResultDataSchema = z.object({
  userSummary: z.string(),
  versionLabel: z.string().max(40),
  assetStatuses: z.record(z.string(), z.string()).optional(),
});

export const snapshotResultDataSchema = z.object({
  gameState: z.record(z.string(), z.unknown()),
  viewingPlayer: z.number(),
});

export type StartTestGameInput = z.infer<typeof startTestGameSchema>;
export type SetTestDateInput = z.infer<typeof setTestDateSchema>;
export type ObserveGameInput = z.infer<typeof observeGameSchema>;
export type TakeActionInput = z.infer<typeof takeActionSchema>;
export type GetHistoryInput = z.infer<typeof getHistorySchema>;
export type RewindToTurnInput = z.infer<typeof rewindToTurnSchema>;
export type SetGameStateInput = z.infer<typeof setGameStateSchema>;
export type QueueRandomInput = z.infer<typeof queueRandomSchema>;
export type StartBuildingInput = z.infer<typeof startBuildingSchema>;
export type MarkBuiltInput = z.infer<typeof markBuiltSchema>;
export type RefreshPreviewInput = z.infer<typeof refreshPreviewSchema>;
export type SnapshotInput = z.infer<typeof snapshotSchema>;

export type StartTestGameResultData = z.infer<typeof startTestGameResultDataSchema>;
export type ObserveGameResultData = z.infer<typeof observeGameResultDataSchema>;
export type TakeActionResultData = z.infer<typeof takeActionResultDataSchema>;
export type GetHistoryResultData = z.infer<typeof getHistoryResultDataSchema>;
export type RewindToTurnResultData = z.infer<typeof rewindToTurnResultDataSchema>;
export type SetGameStateResultData = z.infer<typeof setGameStateResultDataSchema>;
export type QueueRandomResultData = z.infer<typeof queueRandomResultDataSchema>;
export type StartBuildingResultData = z.infer<typeof startBuildingResultDataSchema>;
export type MarkBuiltResultData = z.infer<typeof markBuiltResultDataSchema>;
export type SnapshotResultData = z.infer<typeof snapshotResultDataSchema>;
