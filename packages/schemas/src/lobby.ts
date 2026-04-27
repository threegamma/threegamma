import { z } from "zod";

// Lobby status enum
export const LOBBY_STATUS_SCHEMA = z.enum(["waiting", "ready"]);

// Core lobby schema
export const LOBBY_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number(),
  creatorUserId: z.string(),
  name: z.string().nullable(),
  password: z.string(),
  status: LOBBY_STATUS_SCHEMA,
  maxPlayers: z.number(),
  minPlayers: z.number(),
  matchId: z.number().nullable(), // References matches table when game starts (UNIQUE)
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Lobby player schema
export const LOBBY_PLAYER_SCHEMA = z.object({
  id: z.number(),
  lobbyId: z.number(),
  userId: z.string().nullable(), // NULL for bots and local players
  playerSlot: z.number(),
  playerType: z.enum(["human", "bot", "local"]), // human = online user, bot = AI, local = couch co-op
  isReady: z.boolean(),
  joinedAt: z.date(),
  userEmail: z.string().nullable(), // NULL for bots and local players
  username: z.string().nullable(), // NULL for bots and local players
  botUsername: z.string().nullable(), // Used for bots and local players display name
});

// Lobby with players and game info
export const LOBBY_WITH_PLAYERS_SCHEMA = LOBBY_SCHEMA.extend({
  players: LOBBY_PLAYER_SCHEMA.array(),
  game: z.object({
    title: z.string(),
    slug: z.string(),
    minPlayers: z.number(),
    maxPlayers: z.number(),
    coverImageUrl: z.string().nullish(),
  }),
});

// Lobby list item for API responses
export const LOBBY_LIST_ITEM_SCHEMA = z.object({
  id: z.number(),
  status: z.string(),
  maxPlayers: z.number(),
  createdAt: z.date(),
  updatedAt: z.date(),
  game: z.object({
    title: z.string(),
    slug: z.string(),
  }),
});

// Type exports
export type LobbyStatus = z.infer<typeof LOBBY_STATUS_SCHEMA>;
export type Lobby = z.infer<typeof LOBBY_SCHEMA>;
export type LobbyPlayer = z.infer<typeof LOBBY_PLAYER_SCHEMA>;
export type LobbyWithPlayers = z.infer<typeof LOBBY_WITH_PLAYERS_SCHEMA>;
export type LobbyListItem = z.infer<typeof LOBBY_LIST_ITEM_SCHEMA>;

// Input schemas for API endpoints

export const CREATE_LOBBY_INPUT_SCHEMA = z
  .object({
    gameId: z.number().optional(),
    slug: z.string().optional(),
    name: z.string().optional(),
  })
  .refine((data) => data.gameId !== undefined || data.slug !== undefined, {
    message: "Either gameId or slug must be provided",
  });

export const GET_LOBBY_INPUT_SCHEMA = z.object({
  id: z.number(),
  password: z.string().optional(),
});

export const JOIN_LOBBY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
  password: z.string(),
});

export const ADD_BOT_TO_LOBBY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
});

export const ADD_LOCAL_PLAYER_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
});

export const REMOVE_PLAYER_FROM_LOBBY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
  playerSlot: z.number(),
});

export const SET_LOBBY_READY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
  isReady: z.boolean(),
});

export const START_MATCH_FROM_LOBBY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
  gameParameters: z.record(z.string(), z.unknown()).optional(),
});

export const LEAVE_LOBBY_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
});

export const LOBBY_UPDATES_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
});

export const GET_LOBBY_PLAYERS_INPUT_SCHEMA = z.object({
  lobbyId: z.number(),
});

// Output schemas

export const BASIC_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const JOIN_LOBBY_RESPONSE_SCHEMA = BASIC_RESPONSE_SCHEMA.extend({
  lobby: LOBBY_WITH_PLAYERS_SCHEMA.optional(),
});

export const START_MATCH_RESPONSE_SCHEMA = BASIC_RESPONSE_SCHEMA.extend({
  matchId: z.number().optional(),
});

export const QUICK_START_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  gameParameters: z.record(z.string(), z.unknown()).optional(),
});

export const QUICK_START_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  matchId: z.number().nullable(),
  message: z.string().optional(),
});
