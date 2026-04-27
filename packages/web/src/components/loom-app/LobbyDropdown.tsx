import type { LobbyWithPlayers } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Copy, Monitor, Play, Plus, User, UserPlus, X } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { LobbyMatchResult } from "@/hooks/useLobbyMatchStart";
import { useLobbyMatchStart } from "@/hooks/useLobbyMatchStart";
import { useLobbyUpdates } from "@/hooks/useLobbyUpdates";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";

interface LobbyDropdownProps {
  /** Game ID for DB games */
  gameId?: number;
  /** Slug for example games (alternative to gameId) */
  slug?: string;
  minPlayers: number;
  maxPlayers: number;
  onMatchStart: (result: LobbyMatchResult, lobbyId?: number) => void;
  /** Optional initial lobby ID (e.g., from invite link - already joined) */
  initialLobbyId?: number;
}

interface PlayerSlotProps {
  player: LobbyWithPlayers["players"][number];
  isCreator: boolean;
  currentUserId: string | undefined;
  creatorUserId: string;
  onRemove: (slot: number) => void;
  isRemoving: boolean;
}

function PlayerSlot({
  player,
  isCreator,
  currentUserId,
  creatorUserId,
  onRemove,
  isRemoving,
}: PlayerSlotProps) {
  const isBot = player.playerType === "bot";
  const isLocal = player.playerType === "local";
  const canRemove = isCreator && player.userId !== currentUserId && player.userId !== creatorUserId;

  const getDisplayName = () => {
    if (isBot) return player.botUsername || `Bot ${player.playerSlot}`;
    if (isLocal) return player.botUsername || `Player ${player.playerSlot}`;
    return player.username || `Player ${player.playerSlot}`;
  };

  const getIcon = () => {
    if (isBot) return <Bot className="h-4 w-4 text-muted-foreground shrink-0" />;
    if (isLocal) return <Monitor className="h-4 w-4 text-muted-foreground shrink-0" />;
    return <User className="h-4 w-4 text-muted-foreground shrink-0" />;
  };

  return (
    <div className="flex items-center justify-between px-3 py-2 bg-muted/30 rounded-md">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {getIcon()}
        <span className="text-sm truncate">{getDisplayName()}</span>
        {isBot && (
          <Badge variant="secondary" className="text-[10px] px-1.5 shrink-0">
            AI
          </Badge>
        )}
        {isLocal && (
          <Badge variant="secondary" className="text-[10px] px-1.5 shrink-0">
            Local
          </Badge>
        )}
        {player.userId === creatorUserId && (
          <Badge variant="outline" className="text-[10px] px-1.5 shrink-0">
            Host
          </Badge>
        )}
      </div>
      {canRemove && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRemove(player.playerSlot)}
          disabled={isRemoving}
          className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive shrink-0"
        >
          <X className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
}

interface EmptySlotProps {
  isFirstEmpty: boolean;
  isCreator: boolean;
  onAddBot: () => void;
  onAddLocal: () => void;
  onCopyInvite: () => void;
  isAddingBot: boolean;
  isAddingLocal: boolean;
}

function EmptySlot({
  isFirstEmpty,
  isCreator,
  onAddBot,
  onAddLocal,
  onCopyInvite,
  isAddingBot,
  isAddingLocal,
}: EmptySlotProps) {
  return (
    <div className="flex items-center justify-between px-3 py-2 border border-dashed border-muted-foreground/30 rounded-md">
      <div className="flex items-center gap-2">
        <User className="h-4 w-4 text-muted-foreground/50" />
        <span className="text-sm text-muted-foreground">Waiting...</span>
      </div>
      {isFirstEmpty && isCreator && (
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                onClick={onAddLocal}
                disabled={isAddingLocal}
                className="h-7 px-2"
              >
                <Plus className="h-3 w-3" />
                <Monitor className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add local player</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                onClick={onAddBot}
                disabled={isAddingBot}
                className="h-7 px-2"
              >
                <Plus className="h-3 w-3" />
                <Bot className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add bot</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" onClick={onCopyInvite} className="h-7 px-2">
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Copy invite link</TooltipContent>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

export function LobbyDropdown({
  gameId,
  slug,
  minPlayers,
  maxPlayers,
  onMatchStart,
  initialLobbyId,
}: LobbyDropdownProps) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = React.useState(false);
  const [lobbyId, setLobbyId] = React.useState<number | null>(initialLobbyId ?? null);
  const [selectedPlayerCount, setSelectedPlayerCount] = React.useState(minPlayers);
  const [fillingBots, setFillingBots] = React.useState(false);

  const { startLobbyMatch } = useLobbyMatchStart();

  // Sync lobbyId when initialLobbyId changes (e.g., from invite link)
  React.useEffect(() => {
    if (initialLobbyId !== undefined) {
      setLobbyId(initialLobbyId);
    }
  }, [initialLobbyId]);

  // Query lobby data when we have a lobbyId
  const { data: lobby } = useQuery({
    ...orpc.lobbies.getById.queryOptions({ input: { id: lobbyId ?? 0 } }),
    enabled: lobbyId !== null,
  });

  // Subscribe to real-time lobby updates only when dropdown is open and lobby exists
  useLobbyUpdates({ lobbyId, enabled: isOpen });

  // Helper to invalidate the current lobby query
  const invalidateLobbyQuery = (id: number) => {
    queryClient.invalidateQueries({
      queryKey: orpc.lobbies.getById.queryOptions({ input: { id } }).queryKey,
    });
  };

  // Create lobby mutation
  const createLobbyMutation = useMutation(
    orpc.lobbies.create.mutationOptions({
      onSuccess: (data) => {
        setLobbyId(data.id);
        // No need to invalidate - query will start fresh with new lobbyId
      },
      onError: (error) => {
        toast.error("Failed to create lobby", { description: error.message });
      },
    }),
  );

  // Add bot mutation
  const addBotMutation = useMutation(
    orpc.lobbies.addBot.mutationOptions({
      onSuccess: (_, variables) => {
        invalidateLobbyQuery(variables.lobbyId);
      },
      onError: (error) => {
        toast.error("Failed to add bot", { description: error.message });
      },
    }),
  );

  // Add local player mutation (couch co-op)
  const addLocalMutation = useMutation(
    orpc.lobbies.addLocal.mutationOptions({
      onSuccess: (_, variables) => {
        invalidateLobbyQuery(variables.lobbyId);
      },
      onError: (error) => {
        toast.error("Failed to add local player", { description: error.message });
      },
    }),
  );

  // Remove player mutation
  const removePlayerMutation = useMutation(
    orpc.lobbies.removePlayer.mutationOptions({
      onSuccess: (_, variables) => {
        invalidateLobbyQuery(variables.lobbyId);
      },
      onError: (error) => {
        toast.error("Failed to remove player", { description: error.message });
      },
    }),
  );

  // Start match mutation
  const startMatchMutation = useMutation(
    orpc.lobbies.startMatch.mutationOptions({
      onSuccess: async (data) => {
        if (data.matchId && lobbyId) {
          const result = await startLobbyMatch(data.matchId);
          if (result) {
            onMatchStart(result, lobbyId);
            setIsOpen(false);
          }
        }
      },
      onError: (error) => {
        toast.error("Failed to start match", { description: error.message });
      },
    }),
  );

  // Create lobby when dropdown opens for the first time
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && lobbyId === null && !createLobbyMutation.isPending) {
      createLobbyMutation.mutate({ gameId, slug });
    }
  };

  const handleAddBot = () => {
    if (lobbyId) {
      addBotMutation.mutate({ lobbyId });
    }
  };

  const handleAddLocal = () => {
    if (lobbyId) {
      addLocalMutation.mutate({ lobbyId });
    }
  };

  const handleRemovePlayer = (playerSlot: number) => {
    if (lobbyId) {
      removePlayerMutation.mutate({ lobbyId, playerSlot });
    }
  };

  const handleCopyInviteLink = () => {
    if (lobby) {
      const inviteUrl = `${window.location.origin}/discover/play/${lobby.gameId}?lobbyId=${lobby.id}&password=${lobby.password}`;
      navigator.clipboard.writeText(inviteUrl);
      toast.success("Invite link copied!");
    }
  };

  const handleStartMatch = async () => {
    if (!lobbyId || !lobby) return;

    const currentPlayers = lobby.players.length;
    const botsNeeded = selectedPlayerCount - currentPlayers;

    if (botsNeeded > 0) {
      setFillingBots(true);
      try {
        for (let i = 0; i < botsNeeded; i++) {
          await addBotMutation.mutateAsync({ lobbyId });
        }
      } catch {
        setFillingBots(false);
        return;
      }
      setFillingBots(false);
    }

    startMatchMutation.mutate({ lobbyId });
  };

  // Watch for match started via SSE (for non-creators)
  React.useEffect(() => {
    if (lobby?.matchId && lobby?.id) {
      startLobbyMatch(lobby.matchId).then((result) => {
        if (result) {
          onMatchStart(result, lobby.id);
          setIsOpen(false);
        }
      });
    }
  }, [lobby?.matchId, lobby?.id, onMatchStart, startLobbyMatch]);

  const currentUserId = session?.user?.id;
  const isCreator = lobby?.creatorUserId === currentUserId;
  const playerCount = lobby?.players.length ?? 0;
  const canStart = isCreator && !fillingBots;
  const emptySlots = Math.max(0, selectedPlayerCount - playerCount);

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="h-7 w-7">
          <UserPlus className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[420px]">
        <div className="px-2 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              Players ({playerCount}/{selectedPlayerCount})
            </span>
            {lobby && isCreator && minPlayers !== maxPlayers && (
              <Select
                value={selectedPlayerCount.toString()}
                onValueChange={(v) => setSelectedPlayerCount(Number(v))}
              >
                <SelectTrigger className="h-7 w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from(
                    { length: maxPlayers - minPlayers + 1 },
                    (_, i) => minPlayers + i,
                  ).map((n) => (
                    <SelectItem key={n} value={n.toString()} disabled={n < playerCount}>
                      {n} {n === 1 ? "player" : "players"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DropdownMenuSeparator />

        {/* Loading state */}
        {createLobbyMutation.isPending && (
          <div className="px-3 py-4 text-center text-sm text-muted-foreground">
            Creating lobby...
          </div>
        )}

        {/* Player slots */}
        {lobby && (
          <div className="px-2 py-1.5 space-y-1.5">
            {lobby.players.map((player) => (
              <PlayerSlot
                key={player.id}
                player={player}
                isCreator={isCreator}
                currentUserId={currentUserId}
                creatorUserId={lobby.creatorUserId}
                onRemove={handleRemovePlayer}
                isRemoving={removePlayerMutation.isPending}
              />
            ))}
            {Array.from({ length: emptySlots }).map((_, index) => (
              <EmptySlot
                key={`empty-${index}`}
                isFirstEmpty={index === 0}
                isCreator={isCreator}
                onAddBot={handleAddBot}
                onAddLocal={handleAddLocal}
                onCopyInvite={handleCopyInviteLink}
                isAddingBot={addBotMutation.isPending}
                isAddingLocal={addLocalMutation.isPending}
              />
            ))}
          </div>
        )}

        {/* Start button */}
        {lobby && isCreator && (
          <>
            <DropdownMenuSeparator />
            <div className="p-2">
              <Button
                onClick={handleStartMatch}
                disabled={!canStart || startMatchMutation.isPending || fillingBots}
                className="w-full"
                size="sm"
              >
                <Play className="h-4 w-4 mr-2" />
                {fillingBots
                  ? "Filling slots..."
                  : startMatchMutation.isPending
                    ? "Starting..."
                    : "Start Game"}
              </Button>
              {emptySlots > 0 && (
                <p className="text-xs text-muted-foreground text-center mt-2">
                  {emptySlots} {emptySlots === 1 ? "slot" : "slots"} will be filled with bots
                </p>
              )}
            </div>
          </>
        )}

        {/* Non-creator waiting message */}
        {lobby && !isCreator && (
          <>
            <DropdownMenuSeparator />
            <div className="px-3 py-2 text-center text-xs text-muted-foreground">
              Waiting for host to start the game...
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
