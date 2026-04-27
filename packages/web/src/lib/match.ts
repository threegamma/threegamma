type PlayerType = "human" | "bot" | "local";

export interface ExistingMatchPlayer {
  slot: number;
  username: string;
  playerType: PlayerType;
}

export interface ExistingMatchData {
  matchId: number;
  userSlot: number;
  players: ExistingMatchPlayer[];
  gameId: number | null;
  gameVersionId?: number;
}

/**
 * Build an ExistingMatchData object from the matches.getById API response.
 * Returns null if the match doesn't have lobby/game data.
 */
export function buildExistingMatchData(
  matchId: number,
  match: {
    currentUserSlot?: number | null;
    gameVersionId: number;
    lobby?: {
      players?: Array<{
        playerSlot: number;
        playerType: PlayerType;
        botUsername?: string | null;
        username?: string | null;
      }> | null;
      game?: { gameId: number } | null;
    } | null;
  },
): ExistingMatchData | null {
  if (!match.lobby?.game) return null;

  const players: ExistingMatchPlayer[] = (match.lobby.players ?? []).map((p) => ({
    slot: p.playerSlot,
    username:
      p.playerType === "bot" || p.playerType === "local"
        ? p.botUsername || `Player ${p.playerSlot}`
        : p.username || `Player ${p.playerSlot}`,
    playerType: p.playerType,
  }));

  return {
    matchId,
    userSlot: match.currentUserSlot ?? 1,
    players,
    gameId: match.lobby.game.gameId,
    gameVersionId: match.gameVersionId,
  };
}
