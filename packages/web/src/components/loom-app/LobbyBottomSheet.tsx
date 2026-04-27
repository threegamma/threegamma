import type { LobbyWithPlayers } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Heart,
  Monitor,
  Play,
  Plus,
  User,
  Users,
  X,
} from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useLobbyUpdates } from "@/hooks/useLobbyUpdates";
import { orpc, orpcClient } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { BottomSheet } from "./BottomSheet";
import { InlineDropdown } from "./InlineDropdown";

interface LobbyBottomSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Callback when open state changes */
  onOpenChange: (open: boolean) => void;
  /** Game ID for DB games */
  gameId?: number;
  /** Slug for example games (alternative to gameId) */
  slug?: string;
  minPlayers: number;
  maxPlayers: number;
  /** Called when match starts - receives matchId */
  onMatchStart: (matchId: number, lobbyId: number) => void;
  /** Optional initial lobby ID (e.g., from invite link - already joined) */
  initialLobbyId?: number;
}

interface PlayerSlotProps {
  player: LobbyWithPlayers["players"][number];
  isCreator: boolean;
  currentUserId: string | undefined;
  creatorUserId: string;
  isFriend: boolean;
  onRemove: (slot: number) => void;
  isRemoving: boolean;
}

function PlayerSlot({
  player,
  isCreator,
  currentUserId,
  creatorUserId,
  isFriend,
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
    if (isBot) return <Bot className={`h-4 w-4 text-muted-foreground shrink-0`} />;
    if (isLocal) return <Monitor className={`h-4 w-4 text-muted-foreground shrink-0`} />;
    return <User className={`h-4 w-4 text-muted-foreground shrink-0`} />;
  };

  return (
    <div className={`flex items-center justify-between px-3 py-2.5 bg-muted rounded-lg`}>
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {getIcon()}
        <span className={`text-sm truncate text-foreground`}>{getDisplayName()}</span>
        {isBot && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded bg-card text-muted-foreground shrink-0`}
          >
            AI
          </span>
        )}
        {isLocal && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded bg-card text-muted-foreground shrink-0`}
          >
            Local
          </span>
        )}
        {player.userId === creatorUserId && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded border border-border text-muted-foreground shrink-0`}
          >
            Host
          </span>
        )}
        {isFriend && <Heart className="h-3 w-3 text-pink-500 fill-pink-500 shrink-0" />}
      </div>
      {canRemove && (
        <Button
          type="button"
          onClick={() => onRemove(player.playerSlot)}
          disabled={isRemoving}
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-red-400 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          <span className="sr-only">Remove player</span>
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
  onInviteFriend: () => void;
  isAddingBot: boolean;
  isAddingLocal: boolean;
}

function EmptySlot({
  isFirstEmpty,
  isCreator,
  onAddBot,
  onAddLocal,
  onCopyInvite,
  onInviteFriend,
  isAddingBot,
  isAddingLocal,
}: EmptySlotProps) {
  return (
    <div
      className={`flex items-center justify-between px-3 py-2.5 border border-dashed border-border rounded-lg`}
    >
      <div className="flex items-center gap-2">
        <User className={`h-4 w-4 text-muted-foreground opacity-50`} />
        <span className={`text-sm text-muted-foreground`}>Waiting...</span>
      </div>
      {isFirstEmpty && isCreator && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            onClick={onInviteFriend}
            title="Invite a friend"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-muted-foreground hover:text-foreground"
          >
            <Users className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            onClick={onAddLocal}
            disabled={isAddingLocal}
            title="Add local player"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <Plus className="h-3 w-3" />
            <Monitor className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            onClick={onAddBot}
            disabled={isAddingBot}
            title="Add bot"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <Plus className="h-3 w-3" />
            <Bot className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            onClick={onCopyInvite}
            title="Copy invite link"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-muted-foreground hover:text-foreground"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Mobile-friendly bottom sheet for lobby management.
 * Similar to LobbyDropdown but in a full bottom sheet format.
 */
export function LobbyBottomSheet({
  isOpen,
  onOpenChange,
  gameId,
  slug,
  minPlayers,
  maxPlayers,
  onMatchStart,
  initialLobbyId,
}: LobbyBottomSheetProps) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [lobbyId, setLobbyId] = React.useState<number | null>(initialLobbyId ?? null);
  const [selectedPlayerCount, setSelectedPlayerCount] = React.useState(minPlayers);
  const [fillingBots, setFillingBots] = React.useState(false);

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

  // Subscribe to real-time lobby updates only when sheet is open and lobby exists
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
      onSuccess: (data) => {
        if (data.matchId && lobbyId) {
          onMatchStart(data.matchId, lobbyId);
          onOpenChange(false);
        }
      },
      onError: (error) => {
        toast.error("Failed to start match", { description: error.message });
      },
    }),
  );

  // Create lobby when sheet opens for the first time
  React.useEffect(() => {
    if (isOpen && lobbyId === null && !createLobbyMutation.isPending) {
      createLobbyMutation.mutate({ gameId, slug });
    }
  }, [isOpen, lobbyId, gameId, slug, createLobbyMutation]);

  // Track if we're currently adding a player (prevents rapid clicks)
  const isAddingPlayer = addBotMutation.isPending || addLocalMutation.isPending;

  const handleAddBot = () => {
    if (lobbyId && !isAddingPlayer) {
      addBotMutation.mutate({ lobbyId });
    }
  };

  const handleAddLocal = () => {
    if (lobbyId && !isAddingPlayer) {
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
      onMatchStart(lobby.matchId, lobby.id);
      onOpenChange(false);
    }
  }, [lobby?.matchId, lobby?.id, onMatchStart, onOpenChange]);

  const [showFriendsPicker, setShowFriendsPicker] = React.useState(false);
  const [invitedFriendIds, setInvitedFriendIds] = React.useState<Set<string>>(new Set());

  // Fetch friends list to show friend badges on lobby players
  const { data: friendsData } = useQuery({
    ...orpc.friends.listFriends.queryOptions(),
    enabled: isOpen,
  });
  const friendIds = React.useMemo(
    () => new Set(friendsData?.friends?.map((f) => f.id) ?? []),
    [friendsData],
  );

  const handleInviteFriend = async (friendUserId: string) => {
    if (!lobby) return;
    try {
      await orpcClient.friends.sendGameInvite({
        toUserId: friendUserId,
        gameId: lobby.gameId,
        lobbyId: lobby.id,
        lobbyPassword: lobby.password,
      });
      setInvitedFriendIds((prev) => new Set(prev).add(friendUserId));
      toast.success("Invite sent!");
    } catch {
      toast.error("Failed to send invite");
    }
  };

  const currentUserId = session?.user?.id;
  const isCreator = lobby?.creatorUserId === currentUserId;
  const playerCount = lobby?.players.length ?? 0;
  const canStart = isCreator && !fillingBots;
  const emptySlots = Math.max(0, selectedPlayerCount - playerCount);

  // Players already in lobby (exclude from friend picker)
  const lobbyPlayerIds = React.useMemo(
    () => new Set(lobby?.players.map((p) => p.userId).filter(Boolean) as string[]),
    [lobby?.players],
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) setShowFriendsPicker(false);
        onOpenChange(open);
      }}
      title={showFriendsPicker ? "Invite Friend" : "Multiplayer"}
      titleIcon={
        showFriendsPicker ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setShowFriendsPicker(false)}
            className="-ml-1"
          >
            <ArrowLeft className="w-4 h-4 text-foreground" />
          </Button>
        ) : (
          <Users className={`w-5 h-5 text-primary`} />
        )
      }
      maxHeight="70vh"
    >
      {showFriendsPicker ? (
        <FriendsPicker
          friends={friendsData?.friends ?? []}
          lobbyPlayerIds={lobbyPlayerIds}
          invitedFriendIds={invitedFriendIds}
          onInvite={handleInviteFriend}
        />
      ) : (
        <div className="p-4 space-y-4">
          {/* Player count header */}
          <div className="flex items-center justify-between">
            <span className={`text-sm font-medium text-foreground`}>
              Players ({playerCount}/{selectedPlayerCount})
            </span>
            {lobby && isCreator && minPlayers !== maxPlayers && (
              <InlineDropdown
                value={selectedPlayerCount}
                onChange={setSelectedPlayerCount}
                options={Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => {
                  const n = minPlayers + i;
                  return {
                    value: n,
                    label: `${n} ${n === 1 ? "player" : "players"}`,
                    disabled: n < playerCount,
                  };
                })}
              />
            )}
          </div>

          {/* Loading state */}
          {createLobbyMutation.isPending && (
            <div className={`py-8 text-center text-sm text-muted-foreground`}>
              Creating lobby...
            </div>
          )}

          {/* Player slots */}
          {lobby && (
            <div className="space-y-2">
              {lobby.players.map((player) => (
                <PlayerSlot
                  key={player.id}
                  player={player}
                  isCreator={isCreator}
                  currentUserId={currentUserId}
                  creatorUserId={lobby.creatorUserId}
                  isFriend={!!player.userId && friendIds.has(player.userId)}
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
                  onInviteFriend={() => setShowFriendsPicker(true)}
                  isAddingBot={isAddingPlayer}
                  isAddingLocal={isAddingPlayer}
                />
              ))}
            </div>
          )}

          {/* Start button */}
          {lobby && isCreator && (
            <div className="pt-2">
              <Button
                type="button"
                onClick={handleStartMatch}
                disabled={!canStart || startMatchMutation.isPending || fillingBots}
                className="w-full h-12 gap-2 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="h-5 w-5" />
                {fillingBots
                  ? "Filling slots..."
                  : startMatchMutation.isPending
                    ? "Starting..."
                    : "Start Game"}
              </Button>
              {emptySlots > 0 && (
                <p className={`text-xs text-muted-foreground text-center mt-2`}>
                  {emptySlots} {emptySlots === 1 ? "slot" : "slots"} will be filled with bots
                </p>
              )}
            </div>
          )}

          {/* Non-creator waiting message */}
          {lobby && !isCreator && (
            <div className={`py-4 text-center text-sm text-muted-foreground`}>
              Waiting for host to start the game...
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}

interface FriendsPickerProps {
  friends: Array<{
    id: string;
    name: string;
    username?: string | null;
    avatarUrl?: string | null;
  }>;
  lobbyPlayerIds: Set<string>;
  invitedFriendIds: Set<string>;
  onInvite: (friendUserId: string) => void;
}

function FriendsPicker({
  friends,
  lobbyPlayerIds,
  invitedFriendIds,
  onInvite,
}: FriendsPickerProps) {
  const availableFriends = friends.filter((f) => !lobbyPlayerIds.has(f.id));

  if (friends.length === 0) {
    return (
      <div className="p-8 text-center">
        <Users className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
        <p className="font-medium text-sm">No friends yet</p>
        <p className="text-xs text-muted-foreground mt-1">
          Add friends from the Friends page to invite them
        </p>
      </div>
    );
  }

  if (availableFriends.length === 0) {
    return (
      <div className="p-8 text-center">
        <Check className="h-10 w-10 text-green-500/50 mx-auto mb-3" />
        <p className="font-medium text-sm">All friends are in the lobby</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-2">
      {availableFriends.map((friend) => {
        const invited = invitedFriendIds.has(friend.id);
        return (
          <div
            key={friend.id}
            className="flex items-center justify-between px-3 py-2.5 bg-muted rounded-lg"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarImage src={friend.avatarUrl ?? undefined} />
                <AvatarFallback className="text-xs">
                  {(friend.username ?? friend.name)?.[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm truncate">{friend.username ?? friend.name}</span>
            </div>
            <Button
              size="sm"
              variant={invited ? "ghost" : "default"}
              disabled={invited}
              onClick={() => onInvite(friend.id)}
              className="shrink-0"
            >
              {invited ? (
                <>
                  <Check className="h-3.5 w-3.5 mr-1" />
                  Sent
                </>
              ) : (
                "Invite"
              )}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
