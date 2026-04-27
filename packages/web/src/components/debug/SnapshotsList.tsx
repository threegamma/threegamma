import type { GameSnapshot } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { orpc } from "@/lib/api";

interface SnapshotsListProps {
  matchId: number;
  showAll?: boolean;
}

interface SnapshotEntry {
  id: number;
  timestamp: Date;
  description: string;
  playerId?: number;
}

interface GameHistoryModalProps {
  snapshots: SnapshotEntry[];
  trigger: React.ReactNode;
  matchId: number;
}

function GameHistoryModal({ snapshots, trigger, matchId }: GameHistoryModalProps) {
  const queryClient = useQueryClient();

  const revertMutation = useMutation(
    orpc.matches.revertToSnapshot.mutationOptions({
      onSuccess: (result) => {
        if (result.success) {
          toast.success(result.message);
          // Invalidate all game-related queries to refresh data
          queryClient.invalidateQueries();
        } else {
          toast.error(result.message);
        }
      },
      onError: (error) => {
        toast.error("Failed to revert to snapshot", {
          description: error.message || "Please try again later.",
        });
      },
    }),
  );

  const handleRevert = (snapshotId: number, _index: number) => {
    revertMutation.mutate({
      matchId: matchId,
      snapshotId,
    });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Game History</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-0.5 max-h-96 overflow-y-auto">
          {snapshots.map((snapshot, index) => (
            <div
              key={snapshot.id}
              className="text-xs py-1.5 px-2 hover:bg-muted/50 rounded flex items-center justify-between group transition-colors"
            >
              <div className="flex-1 flex items-center gap-2">
                <span className="text-muted-foreground text-[10px] font-mono">
                  {(index + 1).toString().padStart(2, "0")}
                </span>
                <span className="text-foreground">{snapshot.description}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                  {snapshot.timestamp.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleRevert(snapshot.id, index + 1)}
                  disabled={revertMutation.isPending}
                  title={`Revert to step ${index + 1}`}
                >
                  <RotateCcw className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function SnapshotsList({ matchId, showAll = false }: SnapshotsListProps) {
  const queryClient = useQueryClient();
  const {
    data: rawSnapshots,
    isLoading,
    error,
  } = useQuery(orpc.matches.snapshots.queryOptions({ input: { matchId: matchId } }));

  const revertMutation = useMutation(
    orpc.matches.revertToSnapshot.mutationOptions({
      onSuccess: (result) => {
        if (result.success) {
          toast.success(result.message);
          queryClient.invalidateQueries();
        } else {
          toast.error(result.message);
        }
      },
      onError: (error) => {
        toast.error("Failed to revert to snapshot", {
          description: error.message || "Please try again later.",
        });
      },
    }),
  );

  const formatSnapshotDescription = React.useCallback((snapshot: GameSnapshot): string => {
    const { trigger, actionName, params, message } = snapshot.snapshotData;

    switch (trigger) {
      case "game_started":
        return "Game started";
      case "player_action":
        // If we have a message from the action result, use that
        if (message) {
          return `Player ${snapshot.playerId}: ${message}`;
        }
        // Fallback to generic description if no message
        if (actionName) {
          const formattedParams =
            params && Object.keys(params).length > 0
              ? ` [${Object.entries(params)
                  .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
                  .join(", ")}]`
              : "";
          return `Player ${snapshot.playerId}: "${actionName}"${formattedParams}`;
        }
        return `Player ${snapshot.playerId} performed an action`;
      case "manual_update":
        return "Manual game update";
      case "revert":
        return "Admin reverted game to previous state";
      default:
        return "Unknown action";
    }
  }, []);

  const snapshots: SnapshotEntry[] = React.useMemo(() => {
    if (!rawSnapshots) return [];

    return rawSnapshots
      .map((snapshotRow: Record<string, unknown>) => {
        // Parse the JSONB snapshotData field
        const snapshotData =
          typeof snapshotRow.snapshotData === "string"
            ? JSON.parse(snapshotRow.snapshotData)
            : snapshotRow.snapshotData;

        const snapshot: GameSnapshot = {
          id: snapshotRow.id as number,
          matchId: snapshotRow.matchId as number,
          playerId: snapshotRow.playerId as number | null,
          trigger: snapshotRow.trigger as string,
          snapshotData,
          createdAt: new Date(snapshotRow.createdAt as string | number | Date),
        };

        return {
          id: snapshot.id,
          timestamp: snapshot.createdAt,
          description: formatSnapshotDescription(snapshot),
          playerId: snapshot.playerId || undefined,
        };
      })
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()); // Sort chronologically
  }, [rawSnapshots, formatSnapshotDescription]);

  if (isLoading) {
    return <div className="text-xs text-muted-foreground">Loading game history...</div>;
  }

  if (error) {
    return (
      <div className="text-xs text-red-500">
        Error loading history: {error instanceof Error ? error.message : "Unknown error"}
      </div>
    );
  }

  if (snapshots.length === 0) {
    return <div className="text-xs text-muted-foreground">No game history available</div>;
  }

  const displaySnapshots = showAll ? snapshots : snapshots.slice(-3).reverse();

  if (showAll) {
    // Full history view
    return (
      <div className="flex flex-col h-full">
        <h4 className="text-[11px] font-medium text-muted-foreground mb-2">
          Game History ({snapshots.length})
        </h4>
        <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
          {snapshots.map((snapshot, index) => (
            <div
              key={snapshot.id}
              className="text-xs py-1.5 px-2 hover:bg-muted/30 rounded flex items-center gap-2 transition-colors group"
            >
              <span className="text-[10px] font-mono text-muted-foreground">
                {(index + 1).toString().padStart(2, "0")}
              </span>
              <span className="flex-1 text-foreground">{snapshot.description}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() =>
                  revertMutation.mutate({
                    matchId: matchId,
                    snapshotId: snapshot.id,
                  })
                }
                disabled={revertMutation.isPending}
                title={`Revert to step ${index + 1}`}
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Compact view
  const latestSnapshots = displaySnapshots;
  return (
    <div className="space-y-2 group">
      <div className="flex items-center justify-between mb-1">
        <h4 className="text-[11px] font-medium text-muted-foreground">History</h4>
        <GameHistoryModal
          snapshots={snapshots}
          matchId={matchId}
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-1 py-0 text-[10px] font-normal text-muted-foreground opacity-0 transition-all hover:text-foreground group-hover:opacity-100"
            >
              View All ({snapshots.length})
            </Button>
          }
        />
      </div>
      <div className="space-y-0.5">
        {latestSnapshots.map((snapshot, index) => (
          <div
            key={snapshot.id}
            className="text-xs py-1 px-2 hover:bg-muted/30 rounded flex items-center gap-2 transition-colors"
          >
            <span className="text-[10px] font-mono text-muted-foreground">
              {(snapshots.length - index).toString().padStart(2, "0")}
            </span>
            <span className="flex-1 text-foreground">{snapshot.description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
