import React from "react";
import { orpcClient } from "@/lib/api";
import { logger } from "@/lib/logger";

type PlayerType = "human" | "bot" | "local";

interface MatchPlayer {
  slot: number;
  username: string;
  playerType: PlayerType;
}

interface LobbyMatchResult {
  matchId: number;
  gameId: number | null;
  gameVersionId: number;
  players: MatchPlayer[];
  userSlot: number;
  gameState: Record<string, unknown> | null;
  stateHash: string;
}

interface UseLobbyMatchStartCallbacks {
  onLoadingStart?: () => void;
  onLoadingEnd?: () => void;
  onSuccess?: (result: LobbyMatchResult) => void;
  onError?: (error: unknown) => void;
}

interface UseLobbyMatchStartReturn {
  startLobbyMatch: (matchId: number) => Promise<LobbyMatchResult | null>;
  isLoading: boolean;
}

/**
 * Shared hook for starting a match from a lobby.
 * Handles fetching match details, determining user slot, and loading game state.
 */
export function useLobbyMatchStart(
  callbacks?: UseLobbyMatchStartCallbacks,
): UseLobbyMatchStartReturn {
  const [isLoading, setIsLoading] = React.useState(false);

  // Use ref for callbacks to avoid re-creating startLobbyMatch when callbacks change
  const callbacksRef = React.useRef(callbacks);
  callbacksRef.current = callbacks;

  const startLobbyMatch = React.useCallback(
    async (newMatchId: number): Promise<LobbyMatchResult | null> => {
      setIsLoading(true);
      callbacksRef.current?.onLoadingStart?.();

      try {
        const match = await orpcClient.matches.getById({ id: newMatchId });
        if (!match) {
          throw new Error("Match not found");
        }

        // Use server-provided slot (determined from auth context)
        const userSlot = match.currentUserSlot ?? 1;
        const lobbyPlayers: MatchPlayer[] = [];

        if (match.lobby?.players) {
          for (const player of match.lobby.players) {
            const playerName =
              player.playerType === "bot" || player.playerType === "local"
                ? player.botUsername || `Player ${player.playerSlot}`
                : player.username || `Player ${player.playerSlot}`;
            lobbyPlayers.push({
              slot: player.playerSlot,
              username: playerName,
              playerType: player.playerType,
            });
          }
        }

        const state = await orpcClient.matches.state({ matchId: newMatchId, playerSlot: userSlot });

        const result: LobbyMatchResult = {
          matchId: newMatchId,
          gameId: match.lobby?.game.gameId ?? null,
          gameVersionId: match.gameVersionId,
          players: lobbyPlayers,
          userSlot,
          gameState: state.gameState ?? null,
          stateHash: state.stateHash,
        };

        callbacksRef.current?.onSuccess?.(result);
        return result;
      } catch (err) {
        logger.error("Failed to start lobby match", { error: err });
        callbacksRef.current?.onError?.(err);
        return null;
      } finally {
        setIsLoading(false);
        callbacksRef.current?.onLoadingEnd?.();
      }
    },
    [], // Session is accessed via ref, so no dependency needed
  );

  return {
    startLobbyMatch,
    isLoading,
  };
}

export type {
  PlayerType,
  MatchPlayer,
  LobbyMatchResult,
  UseLobbyMatchStartCallbacks,
  UseLobbyMatchStartReturn,
};
