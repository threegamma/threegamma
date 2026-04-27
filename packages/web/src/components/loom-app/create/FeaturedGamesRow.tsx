import type { Game } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { Clock, Users } from "lucide-react";
import { TilePlaceholder } from "@/components/GameTile";
import { orpc } from "@/lib/api";

interface FeaturedGamesRowProps {
  onSelectGame: (game: Game) => void;
}

export function FeaturedGamesRow({ onSelectGame }: FeaturedGamesRowProps) {
  const { data: games = [], isLoading } = useQuery(
    orpc.games.listFeaturedGames.queryOptions({ input: { limit: 20 } }),
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <p className="text-center text-xs uppercase tracking-[0.2em] text-white/50">
          or pick a game to remix
        </p>
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="shrink-0 w-54 md:w-66 rounded-xl border border-white/20 animate-pulse aspect-16/14"
              style={{ backgroundColor: "oklch(0.42 0.05 169)" }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (games.length === 0) return null;

  return (
    <div className="space-y-4">
      <p className="text-center text-xs uppercase tracking-[0.2em] text-white/50">
        or pick a game to remix
      </p>
      <div
        className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 2rem, black calc(100% - 2rem), transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 2rem, black calc(100% - 2rem), transparent)",
        }}
      >
        {games.map((game) => (
          <RemixTile key={game.id} game={game} onClick={onSelectGame} />
        ))}
      </div>
    </div>
  );
}

interface RemixTileProps {
  game: Game;
  onClick: (game: Game) => void;
}

function RemixTile({ game, onClick }: RemixTileProps) {
  const playerLabel =
    game.minPlayers === game.maxPlayers
      ? `${game.minPlayers}p`
      : `${game.minPlayers}-${game.maxPlayers}p`;

  return (
    <button
      type="button"
      onClick={() => onClick(game)}
      className="shrink-0 w-54 md:w-66 flex flex-col rounded-xl overflow-hidden border border-white/20 shadow-sm group hover:shadow-md transition-shadow text-left cursor-pointer"
      style={{ backgroundColor: "oklch(0.42 0.05 169)" }}
    >
      <div className="relative aspect-16/9 overflow-hidden">
        {game.coverImageUrl ? (
          <img
            src={game.coverImageUrl}
            alt={game.title}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <TilePlaceholder title={game.title} backgroundColor={game.chromeColor} />
        )}
      </div>
      <div className="p-3 flex-1">
        <h3 className="font-medium text-sm text-white line-clamp-2">{game.title}</h3>
        {game.subtitle && (
          <p className="text-xs text-white/60 line-clamp-2 mt-1">{game.subtitle}</p>
        )}
        <div className="flex items-center gap-2 mt-2 text-xs text-white/60">
          <span className="flex items-center gap-0.5">
            <Users className="w-3 h-3" />
            {playerLabel}
          </span>
          {game.estimatedDurationMinutes && (
            <span className="flex items-center gap-0.5">
              <Clock className="w-3 h-3" />
              {game.estimatedDurationMinutes}m
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
