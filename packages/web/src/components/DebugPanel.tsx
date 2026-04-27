import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PlayerSwitcher } from "@/components/debug/PlayerSwitcher";
import { Card, CardContent } from "@/components/ui/card";
import { orpc } from "@/lib/api";

interface MatchData {
  id: number;
  gameVersionId: number;
  status: string;
  playerCount: number;
  gameState: unknown;
  winnerId: number | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  game: {
    title: string;
    slug: string;
  };
  gameVersion: {
    version: number;
  };
}

interface DebugPanelProps {
  match: MatchData;
}

export function DebugPanel({ match }: DebugPanelProps) {
  const [selectedPlayer, _setSelectedPlayer] = useState(1);

  // Get unified state data
  const { data: stateData } = useQuery(
    orpc.matches.state.queryOptions({
      input: { matchId: match.id, playerSlot: selectedPlayer },
    }),
  );

  const gameState = stateData?.gameState as Record<string, unknown> | null;
  const _currentPlayer = (gameState?.currentPlayer as number) || 1;
  const gameStatus = (gameState?.status as string) || "active";
  const winner = gameState?.winner as number | null;

  return (
    <Card className="w-80 flex flex-col py-4 min-h-0">
      <CardContent className="flex-1 flex flex-col gap-4 px-3 overflow-y-auto min-h-0">
        <div className="text-center">
          <h3 className="text-sm font-semibold">{match.game.title}</h3>
          <div className="text-xs text-muted-foreground">
            {gameStatus === "completed"
              ? winner
                ? `Player ${winner} won!`
                : "Game completed"
              : `${match.playerCount || 0} players`}
          </div>
        </div>

        <PlayerSwitcher playerCount={match.playerCount || 0} matchId={match.id} />

        {stateData?.gameState && (
          <div className="border-t pt-4 flex-1 flex flex-col min-h-0">
            <div className="text-xs font-medium mb-2">Game State:</div>
            <pre className="text-xs bg-gray-50 p-2 rounded overflow-auto flex-1">
              {JSON.stringify(stateData.gameState, null, 2)}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
