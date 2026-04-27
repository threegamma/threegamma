import { z } from "zod";

export const listGameContentSchema = z
  .object({
    contentType: z
      .string()
      .optional()
      .describe("Filter by content type key (e.g., 'monsters', 'puzzles')"),
  })
  .describe(`List all content stored for this game.

Returns content items like card decks, daily challenges, question banks.`);

export const getGameContentSchema = z
  .object({
    contentType: z.string().describe("Content type key to retrieve (e.g., 'monsters', 'puzzle')."),
    key: z
      .string()
      .optional()
      .describe("Instance key for variants (e.g., '2025-12-20' for daily, 'winter' for seasonal)"),
  })
  .describe(`Get specific content by type or date.

For daily games, provide a date (YYYY-MM-DD) to get that day's content.`);

const contentItemSchema = z.object({
  contentType: z
    .string()
    .describe(
      "Must match a key from the game's manifest.content (e.g., 'words', 'puzzles', 'questions'). Check the manifest for the exact key name.",
    ),
  key: z
    .string()
    .optional()
    .describe(
      "Unique instance identifier. Each (contentType, key) composite key maps to one row. " +
        "Without a key, there is exactly ONE row per contentType (singleton). " +
        "To store multiple items of the same contentType (e.g., a question bank), each item MUST have a unique key. " +
        "Load collections with services.content.list(contentType), singletons with services.content.require(contentType).",
    ),
  content: z
    .unknown()
    .describe("Content data to store — must match the schema declared in manifest.content"),
});

export const upsertGameContentSchema = z
  .object({
    items: z
      .array(contentItemSchema)
      .min(1)
      .max(100)
      .describe("Array of content items to create or update (1-100 items)"),
  })
  .describe(`Create or update game content (supports bulk operations).

Use to seed question banks, create daily challenges, or update card decks.
Each (contentType, key) pair maps to one row. Items with the same contentType and no key overwrite each other.`);

export const deleteGameContentSchema = z
  .object({
    id: z.number().describe("Content ID to delete"),
  })
  .describe("Delete content by ID.");

export const listPlayerContentSchema = z
  .object({
    playerId: z.string().describe("Player ID to list content for"),
    contentType: z
      .string()
      .optional()
      .describe("Filter by content type (e.g., 'stats', 'progress')"),
  })
  .describe("List all content stored for a specific player.");

export const getPlayerContentSchema = z
  .object({
    playerId: z.string().describe("Player ID to get content for"),
    contentType: z.string().describe("Content type to retrieve (e.g., 'stats', 'progress')"),
    key: z.string().optional().describe("Instance key for variants"),
  })
  .describe("Get specific player content by type and optional key.");

export const upsertPlayerContentSchema = z
  .object({
    playerId: z.string().describe("Player ID to save content for"),
    contentType: z.string().describe("Content type (e.g., 'stats', 'progress')"),
    key: z.string().optional().describe("Instance key for variants"),
    content: z.unknown().describe("Content data to store"),
  })
  .describe("Create or update player content.");

export const deletePlayerContentSchema = z
  .object({
    playerId: z.string().describe("Player ID to delete content for"),
    contentType: z.string().describe("Content type to delete"),
    key: z.string().optional().describe("Instance key for variants"),
  })
  .describe("Delete player content by type and optional key.");

// Result data schemas

const contentItemSummary = z.object({
  id: z.number(),
  contentType: z.string(),
  key: z.string().nullable(),
  createdAt: z.unknown(),
  preview: z.string(),
});

const contentDetail = z.object({
  id: z.number(),
  contentType: z.string(),
  key: z.string().nullable(),
  content: z.unknown(),
  createdAt: z.unknown(),
});

const contentRef = z.object({
  id: z.number(),
  contentType: z.string(),
  key: z.string().nullable(),
});

export const listGameContentResultDataSchema = z.object({
  items: z.array(contentItemSummary),
});

export const getGameContentResultDataSchema = contentDetail;

export const upsertGameContentResultDataSchema = z.object({
  items: z.array(contentRef),
});

export const listPlayerContentResultDataSchema = listGameContentResultDataSchema;
export const getPlayerContentResultDataSchema = contentDetail;
export const upsertPlayerContentResultDataSchema = contentRef;

export type ListGameContentInput = z.infer<typeof listGameContentSchema>;
export type GetGameContentInput = z.infer<typeof getGameContentSchema>;
export type UpsertGameContentInput = z.infer<typeof upsertGameContentSchema>;
export type DeleteGameContentInput = z.infer<typeof deleteGameContentSchema>;
export type ListPlayerContentInput = z.infer<typeof listPlayerContentSchema>;
export type GetPlayerContentInput = z.infer<typeof getPlayerContentSchema>;
export type UpsertPlayerContentInput = z.infer<typeof upsertPlayerContentSchema>;
export type DeletePlayerContentInput = z.infer<typeof deletePlayerContentSchema>;

export type ListGameContentResultData = z.infer<typeof listGameContentResultDataSchema>;
export type GetGameContentResultData = z.infer<typeof getGameContentResultDataSchema>;
export type UpsertGameContentResultData = z.infer<typeof upsertGameContentResultDataSchema>;
export type ListPlayerContentResultData = z.infer<typeof listPlayerContentResultDataSchema>;
export type GetPlayerContentResultData = z.infer<typeof getPlayerContentResultDataSchema>;
export type UpsertPlayerContentResultData = z.infer<typeof upsertPlayerContentResultDataSchema>;
