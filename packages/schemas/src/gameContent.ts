import { z } from "zod";

// Schema type enum
export const CONTENT_SCHEMA_TYPE_SCHEMA = z.enum(["card_deck", "challenge"]);

// Card item schema - flexible properties with required fields
export const CARD_ITEM_SCHEMA = z.object({
  id: z.string(),
  type: z.string(),
  properties: z.record(z.string(), z.unknown()),
});

// Card deck content schema
export const CARD_DECK_CONTENT_SCHEMA = z.object({
  cards: z.array(CARD_ITEM_SCHEMA).min(1, "At least one card is required"),
});

// Challenge item schema - flexible properties
export const CHALLENGE_ITEM_SCHEMA = z.object({
  id: z.string().optional(),
  properties: z.record(z.string(), z.unknown()),
});

export const CHALLENGE_ENTRY_SCHEMA = z.object({
  challenge: z.record(z.string(), z.unknown()),
  items: z.array(CHALLENGE_ITEM_SCHEMA),
});

export const CHALLENGE_CONTENT_SCHEMA = z.object({
  challenges: z.array(CHALLENGE_ENTRY_SCHEMA).min(1, "At least one challenge is required"),
});

export const GAME_CONTENT_DATA_SCHEMA = z.union([
  CARD_DECK_CONTENT_SCHEMA,
  CHALLENGE_CONTENT_SCHEMA,
]);

// Full game content record (as stored in DB)
export const GAME_CONTENT_SCHEMA = z.object({
  id: z.number(),
  gameSlug: z.string(),
  schemaType: CONTENT_SCHEMA_TYPE_SCHEMA,
  schemaVersion: z.number(),
  date: z.string().nullable(),
  content: GAME_CONTENT_DATA_SCHEMA,
  createdAt: z.date(),
});

// Create game content input
export const CREATE_GAME_CONTENT_INPUT_SCHEMA = z.object({
  gameSlug: z.string().min(1, "Game slug is required"),
  schemaType: CONTENT_SCHEMA_TYPE_SCHEMA,
  schemaVersion: z.number().optional(),
  date: z.string().nullish(),
  content: GAME_CONTENT_DATA_SCHEMA,
});

// Submission content schema - flexible
export const SUBMISSION_CONTENT_SCHEMA = z.record(z.string(), z.unknown());

// Game submission record (as stored in DB)
export const GAME_SUBMISSION_SCHEMA = z.object({
  id: z.number(),
  gameSlug: z.string(),
  userId: z.string(),
  targetDate: z.string(),
  content: SUBMISSION_CONTENT_SCHEMA,
  createdAt: z.date(),
});

// Create submission input
export const CREATE_SUBMISSION_INPUT_SCHEMA = z.object({
  gameSlug: z.string().min(1, "Game slug is required"),
  targetDate: z.string().min(1, "Target date is required"),
  content: SUBMISSION_CONTENT_SCHEMA,
});

// Apply theme to content input/output schemas
export const APPLY_THEME_TO_CONTENT_INPUT_SCHEMA = z.object({
  sessionId: z.number(),
  baseGameSlug: z.string(),
  theme: z.string(),
  gameName: z.string().optional(),
});

export const THEMED_CARD_SCHEMA = z.object({
  id: z.string(),
  type: z.string(),
  properties: z.record(z.string(), z.unknown()),
});

export const APPLY_THEME_TO_CONTENT_OUTPUT_SCHEMA = z.object({
  schemaType: CONTENT_SCHEMA_TYPE_SCHEMA,
  themedContent: z.object({
    cards: z.array(THEMED_CARD_SCHEMA).optional(),
    challenges: z.array(CHALLENGE_ENTRY_SCHEMA).optional(),
  }),
});

// Type exports
export type ContentSchemaType = z.infer<typeof CONTENT_SCHEMA_TYPE_SCHEMA>;
export type CardItem = z.infer<typeof CARD_ITEM_SCHEMA>;
export type CardDeckContent = z.infer<typeof CARD_DECK_CONTENT_SCHEMA>;
export type ChallengeItem = z.infer<typeof CHALLENGE_ITEM_SCHEMA>;
export type ChallengeEntry = z.infer<typeof CHALLENGE_ENTRY_SCHEMA>;
export type ChallengeContent = z.infer<typeof CHALLENGE_CONTENT_SCHEMA>;
export type GameContentData = z.infer<typeof GAME_CONTENT_DATA_SCHEMA>;
export type GameContent = z.infer<typeof GAME_CONTENT_SCHEMA>;
export type CreateGameContentInput = z.infer<typeof CREATE_GAME_CONTENT_INPUT_SCHEMA>;
export type SubmissionContent = z.infer<typeof SUBMISSION_CONTENT_SCHEMA>;
export type GameSubmission = z.infer<typeof GAME_SUBMISSION_SCHEMA>;
export type CreateSubmissionInput = z.infer<typeof CREATE_SUBMISSION_INPUT_SCHEMA>;
export type ApplyThemeToContentInput = z.infer<typeof APPLY_THEME_TO_CONTENT_INPUT_SCHEMA>;
export type ThemedCard = z.infer<typeof THEMED_CARD_SCHEMA>;
export type ApplyThemeToContentOutput = z.infer<typeof APPLY_THEME_TO_CONTENT_OUTPUT_SCHEMA>;
