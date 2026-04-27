import { z } from "zod";

const querySchema = z.object({
  query: z.string().describe("A targeted natural-language query"),
  type: z
    .enum(["sdk", "games"])
    .optional()
    .describe("Filter by content type: 'sdk' for SDK code, 'games' for game implementations"),
});

export const searchSchema = z
  .object({
    queries: z
      .array(querySchema)
      .min(1)
      .max(2)
      .describe(
        "A targeted query to search for. Pass a second only if it's closely related to the first; otherwise issue a separate search call.",
      ),
  })
  .describe(`Search the framework for example game code and SDK patterns. This is the default way to find SDK types, services, hooks, and reference-game patterns.

Returns up to 5 results. Search often with specific, focused queries rather than batching everything into one call — small, repeated searches outperform large speculative ones.`);

// Result data schema

export const searchResultDataSchema = z.object({
  results: z.string(),
});

export type SearchInput = z.infer<typeof searchSchema>;
export type SearchResultData = z.infer<typeof searchResultDataSchema>;
