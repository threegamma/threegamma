import type { LobbyPlayer } from "@fifth-door/schemas";

/**
 * Find the player slot for a specific user in a match
 * Returns the playerSlot number (1-indexed) that maps directly to framework player IDs
 */
export function getUserPlayerSlot(
  lobbyPlayers: LobbyPlayer[],
  userId: string | undefined,
): number | null {
  if (!userId) {
    return null;
  }

  const player = lobbyPlayers.find((p) => p.userId === userId);
  return player?.playerSlot ?? null;
}

/**
 * Get player display name for turn status messages
 * Returns username for humans, bot username for bots
 */
export function getPlayerDisplayName(lobbyPlayers: LobbyPlayer[], playerSlot: number): string {
  const player = lobbyPlayers.find((p) => p.playerSlot === playerSlot);

  if (!player) {
    return `Player ${playerSlot}`;
  }

  if (player.playerType === "bot") {
    return player.botUsername || `Bot ${playerSlot}`;
  }

  return player.username || `Player ${playerSlot}`;
}

/**
 * Check if a player slot represents a bot
 */
export function isPlayerSlotBot(lobbyPlayers: LobbyPlayer[], playerSlot: number): boolean {
  const player = lobbyPlayers.find((p) => p.playerSlot === playerSlot);
  return player?.playerType === "bot" || false;
}
