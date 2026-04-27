import { z } from "zod";

// --- Input schemas ---

export const SEND_FRIEND_REQUEST_SCHEMA = z.object({
  code: z.string().min(1),
});

export const FRIEND_REQUEST_ACTION_SCHEMA = z.object({
  id: z.number(),
});

export const REMOVE_FRIEND_SCHEMA = z.object({
  friendUserId: z.string(),
});

// --- Output schemas ---

export const USER_CODE_SCHEMA = z.object({
  code: z.string(),
});

export const FRIEND_REQUEST_RESULT_SCHEMA = z.object({
  id: z.number(),
  status: z.string(),
  createdAt: z.date(),
});

export const INCOMING_FRIEND_REQUEST_SCHEMA = z.object({
  id: z.number(),
  fromUserId: z.string(),
  fromUserName: z.string(),
  fromUserUsername: z.string().nullish(),
  fromUserAvatarUrl: z.string().nullish(),
  status: z.string(),
  createdAt: z.date(),
});

export const OUTGOING_FRIEND_REQUEST_SCHEMA = z.object({
  id: z.number(),
  toUserId: z.string(),
  toUserName: z.string(),
  toUserUsername: z.string().nullish(),
  toUserAvatarUrl: z.string().nullish(),
  status: z.string(),
  createdAt: z.date(),
});

export const FRIEND_SCHEMA = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  friendshipCreatedAt: z.date(),
});

export const FRIEND_LIST_SCHEMA = z.object({
  friends: z.array(FRIEND_SCHEMA),
});

export const LOOKUP_BY_CODE_INPUT_SCHEMA = z.object({
  code: z.string().min(1),
  gameId: z.number().nullish(),
});

export const USER_BY_CODE_SCHEMA = z.object({
  name: z.string(),
  username: z.string().nullish(),
  lastScore: z.number().nullish(),
  gameTitle: z.string().nullish(),
});

export const FRIEND_REQUEST_ERROR_SCHEMA = z.object({
  error: z.enum([
    "SELF_NOT_ALLOWED",
    "ALREADY_FRIENDS",
    "REQUEST_ALREADY_PENDING",
    "INCOMING_REQUEST_EXISTS",
    "USER_NOT_FOUND",
  ]),
  requestId: z.number().nullish(),
});

export type FriendRequestError = z.infer<typeof FRIEND_REQUEST_ERROR_SCHEMA>["error"];

// --- Game invite schemas ---

export const SEND_GAME_INVITE_SCHEMA = z.object({
  toUserId: z.string(),
  gameId: z.number(),
  lobbyId: z.number(),
  lobbyPassword: z.string(),
});

export const DISMISS_GAME_INVITE_SCHEMA = z.object({
  id: z.number(),
});

export const GAME_INVITE_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number(),
  lobbyId: z.number(),
  lobbyPassword: z.string(),
  createdAt: z.date(),
  fromUserName: z.string(),
  fromUserUsername: z.string().nullish(),
  fromUserAvatarUrl: z.string().nullish(),
  gameTitle: z.string(),
  gameCoverImageUrl: z.string().nullish(),
});

// --- Leaderboard scope ---

export const LEADERBOARD_SCOPE_SCHEMA = z.enum(["global", "friends"]);
export type LeaderboardScope = z.infer<typeof LEADERBOARD_SCOPE_SCHEMA>;
