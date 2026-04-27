/**
 * Turn order utilities for multiplayer games.
 */

import type { Player } from "../GameState";

/**
 * Get the next player in turn order.
 * Handles wraparound and optionally skips eliminated/protected players.
 *
 * @param players - Array of all players
 * @param currentPlayerId - ID of the current player
 * @param skipPlayerIds - Optional set of player IDs to skip (eliminated, protected, etc.)
 * @returns ID of the next player
 * @throws Error if no valid next player exists
 *
 * @example
 * ```typescript
 * // Simple turn advancement
 * state.currentPlayer = getNextPlayer(state.players, state.currentPlayer);
 *
 * // Skip eliminated players
 * state.currentPlayer = getNextPlayer(state.players, state.currentPlayer, state.eliminatedPlayers);
 * ```
 */
export function getNextPlayer(
  players: Player[],
  currentPlayerId: number,
  skipPlayerIds?: Set<number>,
): number {
  const activePlayers = skipPlayerIds ? players.filter((p) => !skipPlayerIds.has(p.id)) : players;

  if (activePlayers.length === 0) {
    throw new Error("No active players remaining");
  }

  const currentIndex = activePlayers.findIndex((p) => p.id === currentPlayerId);

  if (currentIndex === -1) {
    return activePlayers[0].id;
  }

  const nextIndex = (currentIndex + 1) % activePlayers.length;
  return activePlayers[nextIndex].id;
}

/**
 * Get the opponent's ID in a 2-player game.
 *
 * @param players - Array of exactly 2 players
 * @param playerId - ID of the current player
 * @returns ID of the opponent
 * @throws Error if not exactly 2 players or player not found
 *
 * @example
 * ```typescript
 * const opponentId = getOpponentId(state.players, playerId);
 * const opponentHand = state.hands.get(opponentId);
 * ```
 */
export function getOpponentId(players: Player[], playerId: number): number {
  if (players.length !== 2) {
    throw new Error("getOpponentId requires exactly 2 players");
  }

  const opponent = players.find((p) => p.id !== playerId);
  if (!opponent) {
    throw new Error("Player not found in players array");
  }

  return opponent.id;
}

/**
 * Get all other player IDs (excluding the given player).
 * Useful for multiplayer games when you need to iterate over opponents.
 *
 * @param players - Array of all players
 * @param playerId - ID of the player to exclude
 * @returns Array of other player IDs
 *
 * @example
 * ```typescript
 * const otherPlayers = getOtherPlayerIds(state.players, playerId);
 * for (const otherId of otherPlayers) {
 *   // Do something with each opponent
 * }
 * ```
 */
export function getOtherPlayerIds(players: Player[], playerId: number): number[] {
  return players.filter((p) => p.id !== playerId).map((p) => p.id);
}
