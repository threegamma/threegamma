import z from "zod";
// Import JOB_FROM_JOIN_SCHEMA for the game with job schema (used in LEFT JOINs)
import { JOB_FROM_JOIN_SCHEMA } from "./jobs";
import { LEADERBOARD_MODE_SCHEMA } from "./matchOutcome";
import { PLAY_STYLE_SCHEMA } from "./playStyle";

/**
 * Structured description of a game for display in the UI.
 */
export const GAME_DESCRIPTION_SCHEMA = z.object({
  /** One-sentence overview of what the game is */
  overview: z.string(),
  /** One-sentence description of the win condition */
  goal: z.string(),
  /** 1-3 short bullet points describing core gameplay */
  gameplay: z.array(z.string()),
  /** One-sentence description of how the game ends */
  end: z.string(),
});

export const GAME_STATUS_SCHEMA = z.enum(["unbuilt", "building", "built", "published"]);

export const BUILD_STAGE_SCHEMA = z.enum(["researching", "building", "testing", "ready"]);

export const GAME_SCHEMA = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string(),
  coverImageUrl: z.string().nullish(),
  chromeColor: z.string().nullish(),
  remixable: z.boolean(),
  remixedFromGameId: z.number().nullish(),
  remixedFromGameTitle: z.string().nullish(),
  minPlayers: z.number(),
  maxPlayers: z.number(),
  estimatedDurationMinutes: z.number().nullable(),
  ownerUserId: z.string(),
  ownerUsername: z.string().nullable(),
  ownerAvatarUrl: z.string().nullish(),
  status: GAME_STATUS_SCHEMA,
  createdAt: z.date(),
  updatedAt: z.date(),
  publishedGameVersionId: z.number().nullable(),
  rulebook: z.string(),
  leaderboardMode: LEADERBOARD_MODE_SCHEMA.nullish(),
  playStyle: PLAY_STYLE_SCHEMA,
});

// Schema for game returned by findBySlug
export const GAME_BY_SLUG_SCHEMA = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string(),
  coverImageUrl: z.string().nullish(),
  chromeColor: z.string().nullish(),
  remixable: z.boolean(),
  remixedFromGameId: z.number().nullish(),
  minPlayers: z.number(),
  maxPlayers: z.number(),
  estimatedDurationMinutes: z.number().nullable(),
  ownerUserId: z.string(),
  ownerUsername: z.string().nullish(),
  ownerAvatarUrl: z.string().nullish(),
  status: GAME_STATUS_SCHEMA,
  createdAt: z.date(),
  updatedAt: z.date(),
  publishedGameVersionId: z.number().nullable(),
  publishedVersionNumber: z.number().nullish(),
  activeVersionNumber: z.number().nullish(),
  rulebook: z.string(),
  publishedVersionRulebook: z.string().nullish(),
  leaderboardMode: LEADERBOARD_MODE_SCHEMA.nullish(),
  playStyle: PLAY_STYLE_SCHEMA,
  persistenceTables: z
    .record(
      z.string(),
      z.object({
        tableName: z.string(),
        displayName: z.string().optional(),
        description: z.string().optional(),
        columns: z.array(
          z.object({
            name: z.string(),
            type: z.string(),
            primaryKey: z.boolean().optional(),
            required: z.boolean().optional(),
            example: z.unknown().optional(),
          }),
        ),
      }),
    )
    .nullish(),
  startScreenConfig: z.lazy(() => START_SCREEN_CONFIG_SCHEMA).nullish(),
  gameDescription: GAME_DESCRIPTION_SCHEMA.nullish(),
  styleReferenceUrl: z.string().nullish(),
  sentForRedditPublishing: z.boolean(),
  redditPublishedGameVersionId: z.number().nullable(),
  redditPublishedVersionNumber: z.number().nullish(),
});

export const START_SCREEN_CONFIG_SCHEMA = z.object({
  titleAnimation: z.string().optional(),
  buttonAnimation: z.string().optional(),
});

export type StartScreenConfig = z.infer<typeof START_SCREEN_CONFIG_SCHEMA>;

export const GAME_WITH_JOB_SCHEMA = GAME_SCHEMA.extend({
  job: JOB_FROM_JOIN_SCHEMA.nullable(),
  latestVersion: z.number().nullable(),
});

export const CREATE_GAME_INPUT_SCHEMA = z.object({
  title: z.string(),
  rulebookContent: z.string().optional(),
});

export const DELETE_GAME_INPUT_SCHEMA = z.object({
  id: z.number(),
});

export const CREATE_FROM_RULEBOOK_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  rulebookContent: z.string(),
});

export const GAME_VERSION_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number(),
  version: z.number(),
  engine: z.enum(["loom", "forge"]),
  isActive: z.boolean(),
  seeded: z.boolean(),
  sdkVersion: z.string().nullable(),
  rolledBackFrom: z.number().nullable(),
  summary: z.string().nullable(),
  forkedFromVersion: z.number().nullable(),
  ancestorGameVersionIds: z.array(z.number()).nullable(),
  versionStatus: z.enum(["draft", "built"]),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Remix suggestion schemas (theme + mechanical share the same shape)
export const REMIX_SUGGESTION_SCHEMA = z.object({
  title: z.string(),
  description: z.string(),
});

export const REMIX_SUGGESTIONS_SCHEMA = z.array(REMIX_SUGGESTION_SCHEMA);

export const GENERATE_THEME_SUGGESTIONS_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  previousSuggestions: REMIX_SUGGESTIONS_SCHEMA.optional(),
});

export const GENERATE_MECHANICAL_SUGGESTIONS_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  selectedTheme: z.string().optional(),
});

// Refinement question schemas (for create flow; aligned with RefinementQuestionService tool JSON)
export const REFINEMENT_QUESTION_OPTION_SCHEMA = z.object({
  value: z.string().min(1, "Option value is required"),
  label: z.string().min(1, "Option label is required"),
});

export const REFINEMENT_QUESTION_SCHEMA = z.object({
  key: z.string().min(1, "Question key is required"),
  question: z.string().min(1, "Question text is required"),
  options: z
    .array(REFINEMENT_QUESTION_OPTION_SCHEMA)
    .min(3, "Each question needs at least 3 options")
    .max(4, "Each question needs at most 4 options"),
});

export const GENERATE_REFINEMENT_QUESTIONS_INPUT_SCHEMA = z.object({
  idea: z.string().trim().min(1, "Idea is required").max(8000, "Idea is too long"),
});

export const GENERATE_REFINEMENT_QUESTIONS_OUTPUT_SCHEMA = z.object({
  questions: z
    .array(REFINEMENT_QUESTION_SCHEMA)
    .min(2, "Expected 2-3 refinement questions")
    .max(3, "Expected 2-3 refinement questions"),
});

export type RefinementQuestion = z.infer<typeof REFINEMENT_QUESTION_SCHEMA>;
export type RefinementQuestionOption = z.infer<typeof REFINEMENT_QUESTION_OPTION_SCHEMA>;

export type GameDescription = z.infer<typeof GAME_DESCRIPTION_SCHEMA>;

/** Theme palette names */
export const THEME_NAME_SCHEMA = z.enum(["standard", "neon", "earth"]);
export type ThemeNameDb = z.infer<typeof THEME_NAME_SCHEMA>;

/** Primary/accent color names (all named colors except gray) */
export const PRIMARY_COLOR_NAME_SCHEMA = z.enum([
  "forest",
  "blue",
  "orange",
  "amber",
  "violet",
  "green",
  "crimson",
  "pink",
  "teal",
  "sky",
  "lime",
  "rose",
  "indigo",
]);
export type PrimaryColorNameDb = z.infer<typeof PRIMARY_COLOR_NAME_SCHEMA>;

/**
 * Schema for the manifest JSONB column on the games table.
 * Stores the full compiled GameManifest. Fields beyond these are
 * preserved via looseObject but not validated.
 */
export const GAME_MANIFEST_SCHEMA = z.looseObject({
  name: z.string().optional(),
  minPlayers: z.number(),
  maxPlayers: z.number(),
  description: GAME_DESCRIPTION_SCHEMA.nullish(),
  leaderboardMode: LEADERBOARD_MODE_SCHEMA.optional(),
  playStyle: PLAY_STYLE_SCHEMA.optional(),
  showVictoryScreen: z.boolean().optional(),
});

export type GameManifestDb = z.infer<typeof GAME_MANIFEST_SCHEMA>;
export type GameStatus = z.infer<typeof GAME_STATUS_SCHEMA>;
export type BuildStage = z.infer<typeof BUILD_STAGE_SCHEMA>;
export type Game = z.infer<typeof GAME_SCHEMA>;
export type GameBySlug = z.infer<typeof GAME_BY_SLUG_SCHEMA>;
export type GameWithJob = z.infer<typeof GAME_WITH_JOB_SCHEMA>;
export type CreateGameInput = z.infer<typeof CREATE_GAME_INPUT_SCHEMA>;
export type GameVersion = z.infer<typeof GAME_VERSION_SCHEMA>;
export type RemixSuggestion = z.infer<typeof REMIX_SUGGESTION_SCHEMA>;
