import { z } from "zod";

export const SNAPSHOT_DATA_SCHEMA = z.object({
  trigger: z.enum(["game_started", "player_action", "manual_update", "revert"]),
  actionName: z.string().optional(),
  params: z.record(z.string(), z.unknown()).optional(), // Table-based parameters
  success: z.boolean().optional(),
  message: z.string().optional(),
  revertedToSnapshotId: z.number().optional(),
  gameState: z.record(z.string(), z.unknown()),
});

export const GAME_SNAPSHOT_SCHEMA = z.object({
  id: z.number(),
  matchId: z.number(),
  playerId: z.number().nullable(),
  trigger: z.string(),
  snapshotData: SNAPSHOT_DATA_SCHEMA,
  createdAt: z.date(),
});

export type SnapshotData = z.infer<typeof SNAPSHOT_DATA_SCHEMA>;
export type GameSnapshot = z.infer<typeof GAME_SNAPSHOT_SCHEMA>;
