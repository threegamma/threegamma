import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";
import { useDebugStore } from "@/stores/debugStore";

interface PlayerStateViewProps {
  matchId: number;
}

export function PlayerStateView({ matchId }: PlayerStateViewProps) {
  const selectedPlayer = useDebugStore((state) => state.selectedPlayer);

  const { data: stateData } = useQuery(
    orpc.matches.state.queryOptions({
      input: { matchId: matchId, playerSlot: selectedPlayer },
    }),
  );

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground">Player {selectedPlayer} State</h4>
      <div className="text-[8px] bg-muted p-2 rounded font-mono overflow-auto leading-none">
        <pre>{JSON.stringify(stateData?.gameState, null, 2)}</pre>
      </div>
    </div>
  );
}
