import { z } from "zod";
import { GAME_STATE_SCHEMA } from "./gameState";
import { LOBBY_PLAYER_SCHEMA } from "./lobby";

// Match status enum - only gameplay states
export const MATCH_STATUS_SCHEMA = z.enum(["waiting", "active", "completed"]);

// Core match schema - for gameplay only
export const MATCH_SCHEMA = z.object({
  id: z.number(),
  gameVersionId: z.number(),
  status: MATCH_STATUS_SCHEMA,
  playerCount: z.number(),
  gameState: GAME_STATE_SCHEMA.nullable(),
  isStudio: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
  completedAt: z.date().nullable(),
});

// Match with engine info (for simulation)
export const MATCH_WITH_GAME_CODE_SCHEMA = MATCH_SCHEMA.extend({
  engine: z.enum(["loom"]),
});

// Match with lobby info (includes players from lobby that created this match)
export const MATCH_WITH_LOBBY_SCHEMA = MATCH_SCHEMA.extend({
  lobby: z
    .object({
      id: z.number(),
      name: z.string().nullable(),
      creatorUserId: z.string(),
      password: z.string(),
      players: LOBBY_PLAYER_SCHEMA.array(),
      game: z.object({
        gameId: z.number(),
        title: z.string(),
        slug: z.string(),
        minPlayers: z.number(),
        maxPlayers: z.number(),
        rulebook: z.string(),
        engine: z.enum(["loom"]),
        leaderboardMode: z
          .enum(["none", "competitive", "high_score", "low_score", "win_loss"])
          .optional(),
      }),
    })
    .nullable(),
  // The current user's player slot (determined server-side from auth)
  // Optional because repository methods don't have user context - router adds it
  currentUserSlot: z.number().nullable().optional(),
});

// Match list item for API responses
export const MATCH_LIST_ITEM_SCHEMA = z.object({
  id: z.number(),
  status: z.string(),
  playerCount: z.number(),
  createdAt: z.date(),
  updatedAt: z.date(),
  completedAt: z.date().nullable(),
  game: z.object({
    title: z.string(),
    slug: z.string(),
  }),
  lobbyName: z.string().nullable(),
});

// Type exports
export type MatchStatus = z.infer<typeof MATCH_STATUS_SCHEMA>;
export type Match = z.infer<typeof MATCH_SCHEMA>;
export type MatchWithGameCode = z.infer<typeof MATCH_WITH_GAME_CODE_SCHEMA>;
export type MatchWithLobby = z.infer<typeof MATCH_WITH_LOBBY_SCHEMA>;
export type MatchListItem = z.infer<typeof MATCH_LIST_ITEM_SCHEMA>;

// Input schemas for match gameplay endpoints

export const GET_MATCH_INPUT_SCHEMA = z.object({
  id: z.number(),
});

export const MATCH_STATE_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  playerSlot: z.number(),
});

export const MATCH_EXECUTE_ACTION_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  playerSlot: z.number(),
  actionName: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

export const GET_MATCH_SNAPSHOTS_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

export const REVERT_MATCH_SNAPSHOT_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  snapshotId: z.number(),
});

export const MARK_MATCH_FINISHED_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

export const MATCH_UPDATES_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  playerSlot: z.number(),
});

export const LEAVE_MATCH_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

export const RESTART_MATCH_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

// Output schemas

// Loom input schemas for suit selection, text entry, etc.
// Option must have at least label or icon - use union to match TypeScript union type
const LOOM_INPUT_OPTION_SCHEMA = z.union([
  // Option with label (icon optional)
  z.object({
    id: z.string(),
    label: z.string(),
    icon: z.string().optional(),
    disabled: z.boolean().optional(),
    selected: z.boolean().optional(),
  }),
  // Option with icon only (no label)
  z.object({
    id: z.string(),
    icon: z.string(),
    disabled: z.boolean().optional(),
    selected: z.boolean().optional(),
  }),
]);

const LOOM_LETTER_STATE_SCHEMA = z.object({
  color: z.string().optional(),
  disabled: z.boolean().optional(),
});

// Options input must have at least primary or secondary - use union to match TypeScript union type
const LOOM_OPTIONS_INPUT_SCHEMA = z.union([
  // Options input with at least a primary button
  z.object({
    type: z.literal("options"),
    id: z.string(),
    playerId: z.number().optional(),
    primary: LOOM_INPUT_OPTION_SCHEMA,
    secondary: z.array(LOOM_INPUT_OPTION_SCHEMA).optional(),
    hint: z.string().optional(),
  }),
  // Options input with at least secondary buttons (no primary)
  z.object({
    type: z.literal("options"),
    id: z.string(),
    playerId: z.number().optional(),
    primary: LOOM_INPUT_OPTION_SCHEMA.optional(),
    secondary: z.array(LOOM_INPUT_OPTION_SCHEMA),
    hint: z.string().optional(),
  }),
]);

const LOOM_TEXT_INPUT_SCHEMA = z.object({
  type: z.literal("text"),
  id: z.string(),
  playerId: z.number().optional(),
  placeholder: z.string().optional(),
  maxLength: z.number().optional(),
  letters: z.record(z.string(), LOOM_LETTER_STATE_SCHEMA).optional(),
  keyboard: z.enum(["alpha", "alpha-space", "alphanumeric", "alphanumeric-space"]),
  targetIds: z.array(z.string()).optional(),
  hint: z.string().optional(),
});

const LOOM_NUMBER_INPUT_SCHEMA = z.object({
  type: z.literal("number"),
  id: z.string(),
  playerId: z.number().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  hint: z.string().optional(),
});

const LOOM_LETTERS_INPUT_SCHEMA = z.object({
  type: z.literal("letters"),
  id: z.string(),
  playerId: z.number().optional(),
  letters: z.record(z.string(), LOOM_LETTER_STATE_SCHEMA),
  hint: z.string().optional(),
});

const LOOM_DIGITS_INPUT_SCHEMA = z.object({
  type: z.literal("digits"),
  id: z.string(),
  playerId: z.number().optional(),
  digits: z.record(z.string(), LOOM_LETTER_STATE_SCHEMA),
  hint: z.string().optional(),
});

const LOOM_MULTI_SELECT_INPUT_SCHEMA = z.object({
  type: z.literal("multi-select"),
  id: z.string(),
  prompt: z.string(),
  playerId: z.number().optional(),
  targetIds: z.array(z.string()),
  count: z.number().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  hint: z.string().optional(),
});

export const LOOM_INPUT_SCHEMA = z.union([
  LOOM_OPTIONS_INPUT_SCHEMA,
  LOOM_TEXT_INPUT_SCHEMA,
  LOOM_NUMBER_INPUT_SCHEMA,
  LOOM_LETTERS_INPUT_SCHEMA,
  LOOM_DIGITS_INPUT_SCHEMA,
  LOOM_MULTI_SELECT_INPUT_SCHEMA,
]);

export type LoomInput = z.infer<typeof LOOM_INPUT_SCHEMA>;

// Field constraint for a single input field
export const FIELD_CONSTRAINT_SCHEMA = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    pattern: z.string().optional(),
  }),
  z.object({
    type: z.literal("number"),
    min: z.number().optional(),
    max: z.number().optional(),
  }),
  z.object({
    type: z.literal("select"),
    options: z.array(z.object({ id: z.string(), label: z.string() })),
    min: z.number().optional(),
    max: z.number().optional(),
  }),
]);

export type FieldConstraint = z.infer<typeof FIELD_CONSTRAINT_SCHEMA>;

// Input constraints for actions that require user input
export const INPUT_CONSTRAINTS_SCHEMA = z.record(z.string(), FIELD_CONSTRAINT_SCHEMA);

export type InputConstraints = z.infer<typeof INPUT_CONSTRAINTS_SCHEMA>;

// Available action returned by getActions
export const AVAILABLE_ACTION_SCHEMA = z.object({
  name: z.string(),
  label: z.string(),
  description: z.string().optional(),
  input: INPUT_CONSTRAINTS_SCHEMA.optional(),
  data: z.unknown().optional(),
});

export type AvailableAction = z.infer<typeof AVAILABLE_ACTION_SCHEMA>;

export const MATCH_STATE_RESPONSE_SCHEMA = z.object({
  gameState: z.record(z.string(), z.unknown()).nullable(),
  inputs: z.array(LOOM_INPUT_SCHEMA).optional(),
  /** Available actions for the current player */
  actions: z.array(AVAILABLE_ACTION_SCHEMA).optional(),
  stateHash: z.string(),
  /** Whether the match is complete */
  isGameComplete: z.boolean().optional(),
  /** Final timer value in seconds (from match_results.game_timer_accumulated) */
  gameTimerAccumulated: z.number().nullable().optional(),
});

export const EXECUTE_ACTION_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
  events: z
    .array(
      z.object({
        type: z.string(),
        data: z.unknown(),
        targetPlayerIds: z.array(z.number()).optional(),
      }),
    )
    .optional(),
  gameState: z.record(z.string(), z.unknown()).nullable().optional(),
  layout: z.unknown().optional(),
  inputs: z.array(LOOM_INPUT_SCHEMA).optional(),
});

export const REVERT_MATCH_SNAPSHOT_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const MARK_MATCH_FINISHED_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const LEAVE_MATCH_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const RESTART_MATCH_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

// Match results schemas
export const GET_MATCH_RESULTS_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

export const MATCH_RESULT_ITEM_SCHEMA = z.object({
  playerId: z.number(),
  outcome: z.enum(["win", "loss", "draw", "complete", "eliminated", "quit"]),
  score: z.number().nullish(),
  placement: z.number().nullish(),
});

export const GET_MATCH_RESULTS_RESPONSE_SCHEMA = z.array(MATCH_RESULT_ITEM_SCHEMA);

export type MatchResultItem = z.infer<typeof MATCH_RESULT_ITEM_SCHEMA>;
export type GetMatchResultsInput = z.infer<typeof GET_MATCH_RESULTS_INPUT_SCHEMA>;
export type GetMatchResultsResponse = z.infer<typeof GET_MATCH_RESULTS_RESPONSE_SCHEMA>;

// Match log schemas
export const MATCH_LOG_ENTRY_SCHEMA = z.object({
  id: z.number(),
  matchId: z.number(),
  text: z.string(),
  visibleTo: z.array(z.string()).nullable(),
  visibleExcept: z.array(z.string()).nullable(),
  createdAt: z.date(),
});

export const GET_MATCH_LOGS_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  playerSlot: z.string(),
  offset: z.number().optional(),
  limit: z.number().optional(),
});

export const GET_MATCH_LOGS_RESPONSE_SCHEMA = z.array(MATCH_LOG_ENTRY_SCHEMA);

export type MatchLogEntry = z.infer<typeof MATCH_LOG_ENTRY_SCHEMA>;
export type GetMatchLogsInput = z.infer<typeof GET_MATCH_LOGS_INPUT_SCHEMA>;
export type GetMatchLogsResponse = z.infer<typeof GET_MATCH_LOGS_RESPONSE_SCHEMA>;

// Sound effect event schema
export const SOUND_EFFECT_EVENT_SCHEMA = z.object({
  type: z.literal("sound_effect"),
  data: z.object({
    sound: z.string(),
    volume: z.number().optional(),
  }),
  targetPlayerIds: z.array(z.number()).optional(),
});

export type SoundEffectEvent = z.infer<typeof SOUND_EFFECT_EVENT_SCHEMA>;

export const REPORT_GAME_INPUT_SCHEMA = z.object({
  matchId: z.number().optional(),
  gameId: z.number().optional(),
  reason: z.string().min(1).max(500),
});

export const REPORT_GAME_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
});

export type ReportGameInput = z.infer<typeof REPORT_GAME_INPUT_SCHEMA>;
export type ReportGameResponse = z.infer<typeof REPORT_GAME_RESPONSE_SCHEMA>;

export const REPORT_NAVIGATION_ATTEMPT_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  api: z.string(),
});

export const REPORT_NAVIGATION_ATTEMPT_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
});

export type ReportNavigationAttemptInput = z.infer<typeof REPORT_NAVIGATION_ATTEMPT_INPUT_SCHEMA>;
export type ReportNavigationAttemptResponse = z.infer<
  typeof REPORT_NAVIGATION_ATTEMPT_RESPONSE_SCHEMA
>;
