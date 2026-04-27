import { Link } from "@tanstack/react-router";
import { Play, Swords, UserPlus } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { copyChallengeLinkToClipboard } from "@/lib/challenge";

interface TileActionsProps {
  gameId: number;
  maxPlayers: number;
  playTo: string;
  playParams?: Record<string, string>;
  lobbyTo?: string;
  lobbyParams?: Record<string, string>;
  isPuzzle?: boolean;
}

export function TileActions({
  gameId,
  maxPlayers,
  playTo,
  playParams,
  lobbyTo,
  lobbyParams,
  isPuzzle = false,
}: TileActionsProps) {
  const isSolo = maxPlayers <= 1;
  const params = playParams ?? { gameId: String(gameId) };

  const handleChallenge = React.useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      copyChallengeLinkToClipboard(gameId, isPuzzle);
    },
    [gameId, isPuzzle],
  );

  return (
    <div className="flex items-center gap-2 pointer-events-auto">
      <Link
        to={playTo}
        params={params}
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/20 px-4 py-2 text-sm font-display font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/30"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        Play
      </Link>

      {isSolo ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleChallenge}
          className="size-9 shrink-0 rounded-lg bg-white/20 text-white backdrop-blur-sm hover:bg-white/30 hover:text-white"
        >
          <Swords className="w-4 h-4" />
        </Button>
      ) : (
        <Link
          to={lobbyTo ?? playTo}
          params={lobbyParams ?? params}
          search={{ lobby: true }}
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          className="flex shrink-0 items-center justify-center rounded-lg bg-white/20 p-2 text-white backdrop-blur-sm transition-colors hover:bg-white/30"
        >
          <UserPlus className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}
