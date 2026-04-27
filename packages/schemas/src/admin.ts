import { z } from "zod";

export const ADMIN_METABASE_EMBED_URL_SCHEMA = z.object({
  url: z.string().url(),
});

export const ADMIN_METABASE_EMBED_URL_INPUT_SCHEMA = z.object({
  dashboardId: z.number().int().positive(),
});

export const ADMIN_USER_SEARCH_INPUT_SCHEMA = z.object({
  query: z.string().trim().default(""),
  limit: z.number().int().min(1).max(100).default(20),
});

export const ADMIN_USER_SEARCH_RESULT_SCHEMA = z.object({
  userId: z.string(),
  email: z.string(),
  name: z.string(),
  username: z.string().nullish(),
  admin: z.boolean(),
  createdAt: z.date(),
  lastActiveAt: z.date().nullish(),
  totalGames: z.number(),
  publishedGames: z.number(),
  totalMatchesPlayed: z.number(),
});

export const ADMIN_USER_SEARCH_RESPONSE_SCHEMA = z.array(ADMIN_USER_SEARCH_RESULT_SCHEMA);

export const ADMIN_USER_DETAIL_INPUT_SCHEMA = z.object({
  userId: z.string(),
});

export const ADMIN_USER_ACTIVITY_SCHEMA = z.object({
  type: z.enum(["session", "game_created", "game_published", "match_played"]),
  createdAt: z.date(),
  label: z.string(),
});

export const ADMIN_USER_DETAIL_SCHEMA = z.object({
  userId: z.string(),
  email: z.string(),
  name: z.string(),
  username: z.string().nullish(),
  admin: z.boolean(),
  createdAt: z.date(),
  lastActiveAt: z.date().nullish(),
  totalSessions: z.number(),
  totalGames: z.number(),
  publishedGames: z.number(),
  totalMatchesPlayed: z.number(),
  completedMatchesPlayed: z.number(),
  totalMatchesOnCreatedGames: z.number(),
  recentActivity: z.array(ADMIN_USER_ACTIVITY_SCHEMA),
});

export type AdminMetabaseEmbedUrl = z.infer<typeof ADMIN_METABASE_EMBED_URL_SCHEMA>;
export type AdminMetabaseEmbedUrlInput = z.infer<typeof ADMIN_METABASE_EMBED_URL_INPUT_SCHEMA>;
export type AdminUserSearchInput = z.infer<typeof ADMIN_USER_SEARCH_INPUT_SCHEMA>;
export type AdminUserSearchResult = z.infer<typeof ADMIN_USER_SEARCH_RESULT_SCHEMA>;
export type AdminUserDetailInput = z.infer<typeof ADMIN_USER_DETAIL_INPUT_SCHEMA>;
export type AdminUserDetail = z.infer<typeof ADMIN_USER_DETAIL_SCHEMA>;
