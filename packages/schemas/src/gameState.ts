import { z } from "zod";

/**
 * Schema for game state stored in matches.gameState column.
 * Matches the LoomStoredState structure from the orchestrator.
 */
export const GAME_STATE_SCHEMA = z.object({
  currentPhase: z.string(),
  gameState: z.record(z.string(), z.unknown()),
  isComplete: z.boolean().optional(),
});

export type GameState = z.infer<typeof GAME_STATE_SCHEMA>;
