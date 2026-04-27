import type { LobbyPlayer } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { orpc } from "@/lib/api";
import { useDebugStore } from "@/stores/debugStore";

interface PlayerSwitcherProps {
  playerCount: number;
  matchId: number;
  lobbyPlayers?: LobbyPlayer[];
}

export function PlayerSwitcher({ playerCount, matchId, lobbyPlayers }: PlayerSwitcherProps) {
  const { selectedPlayer, setSelectedPlayer } = useDebugStore();
  const previousCurrentPlayer = useRef<number | null>(null);

  const { data: stateData } = useQuery(
    orpc.matches.state.queryOptions({
      input: { matchId: matchId, playerSlot: 1 },
    }),
  );

  // Use lobbyPlayers passed from parent
  const matchPlayers = lobbyPlayers || [];

  const eligiblePlayers = useMemo(() => {
    const gameState = stateData?.gameState as Record<string, unknown> | null;
    if (
      gameState?.currentPlayers &&
      Array.isArray(gameState.currentPlayers) &&
      gameState.currentPlayers.length > 0
    ) {
      return gameState.currentPlayers as number[];
    } else if (gameState?.currentPlayer) {
      return [gameState.currentPlayer as number];
    } else {
      return [1];
    }
  }, [stateData]);

  const currentPlayer = eligiblePlayers[0] || 1;

  useEffect(() => {
    // Only auto-sync when currentPlayer actually changes in the game
    if (currentPlayer !== previousCurrentPlayer.current) {
      setSelectedPlayer(currentPlayer);
      previousCurrentPlayer.current = currentPlayer;
    }
  }, [currentPlayer, setSelectedPlayer]);

  return (
    <div className="flex items-center gap-2">
      <div className="text-xs text-muted-foreground">
        {eligiblePlayers.length === 1
          ? `(Current: P${eligiblePlayers[0]})`
          : `(Current: P${eligiblePlayers.join(", P")})`}
      </div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: playerCount }, (_, i) => {
          const playerId = i + 1;
          const isCurrent = eligiblePlayers.includes(playerId);
          const matchPlayer = matchPlayers.find((mp) => mp.playerSlot === playerId);
          const isBot = matchPlayer?.playerType === "bot";

          return (
            <Button
              key={playerId}
              variant={selectedPlayer === playerId ? "default" : "outline"}
              size="sm"
              className="h-7 px-2 text-xs flex items-center gap-1"
              onClick={() => setSelectedPlayer(playerId)}
            >
              P{playerId}
              {isBot && <Icon icon="robot" className="w-3 h-3" />}
              {isCurrent && <Icon icon="target" className="w-3 h-3" />}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
