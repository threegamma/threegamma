import type { Game } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clock, Heart, Play, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSavedGameIds } from "@/hooks/useSavedGameIds";
import { orpc, orpcClient } from "@/lib/api";
import { cn } from "@/lib/utils";
import { MobileAppShell } from "./MobileAppShell";

export function FeaturedMode() {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const savedGameIds = useSavedGameIds();

  const saveMutation = useMutation({
    mutationFn: async ({ gameId, save }: { gameId: number; save: boolean }) => {
      if (save) {
        await orpcClient.savedGames.save({ gameId });
      } else {
        await orpcClient.savedGames.unsave({ gameId });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.games.listCommunityGames.key() });
      queryClient.invalidateQueries({ queryKey: orpc.games.listFeaturedGames.key() });
      queryClient.invalidateQueries({ queryKey: orpc.savedGames.list.key() });
    },
  });

  const { data: featuredGames = [], isLoading: loadingFeatured } = useQuery(
    orpc.games.listFeaturedGames.queryOptions({
      input: { limit: 50 },
    }),
  );

  const { data: communityGames = [], isLoading: loadingCommunity } = useQuery(
    orpc.games.listCommunityGames.queryOptions({
      input: { limit: 50 },
    }),
  );

  const allGames = useMemo(() => {
    const featuredIds = new Set(featuredGames.map((g) => g.id));
    const uniqueCommunity = communityGames.filter((g) => !featuredIds.has(g.id));
    return [...featuredGames, ...uniqueCommunity];
  }, [featuredGames, communityGames]);

  const isLoading = loadingFeatured || loadingCommunity;
  const handleToggleSave = (gameId: number, currentlySaved: boolean) => {
    saveMutation.mutate({ gameId, save: !currentlySaved });
  };

  if (isMobile) {
    return (
      <MobileAppShell variant="page">
        <FeaturedFeed
          games={allGames}
          isLoading={isLoading}
          savedGameIds={savedGameIds}
          onToggleSave={handleToggleSave}
        />
      </MobileAppShell>
    );
  }

  return (
    <PageContainer className="min-h-0 px-0 py-0">
      <FeaturedFeed
        games={allGames}
        isLoading={isLoading}
        savedGameIds={savedGameIds}
        onToggleSave={handleToggleSave}
      />
    </PageContainer>
  );
}

interface FeaturedFeedProps {
  games: Game[];
  isLoading: boolean;
  savedGameIds: Set<number>;
  onToggleSave: (gameId: number, currentlySaved: boolean) => void;
}

const CARD_GAP_PX = 16;
const CARD_PADDING_PX = 24;

function FeaturedFeed({ games, isLoading, savedGameIds, onToggleSave }: FeaturedFeedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => setCardHeight(el.clientHeight - CARD_PADDING_PX * 2);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (isLoading) {
    return (
      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-y-auto snap-y snap-mandatory"
        style={{ padding: CARD_PADDING_PX }}
      >
        <div className="flex flex-col items-center" style={{ gap: CARD_GAP_PX }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="w-full max-w-md bg-muted animate-pulse rounded-2xl snap-start"
              style={{ height: cardHeight ?? "80vh" }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="min-h-0 flex-1 overflow-y-auto snap-y snap-mandatory overscroll-y-contain"
      style={{ padding: CARD_PADDING_PX, scrollPaddingTop: CARD_PADDING_PX }}
    >
      <div className="flex flex-col items-center" style={{ gap: CARD_GAP_PX }}>
        {games.map((game) => (
          <FeaturedCard
            key={game.id}
            game={game}
            cardHeight={cardHeight}
            isSaved={savedGameIds.has(game.id)}
            onToggleSave={onToggleSave}
          />
        ))}
      </div>
    </div>
  );
}

interface FeaturedCardProps {
  game: Game;
  cardHeight: number | null;
  isSaved: boolean;
  onToggleSave: (gameId: number, currentlySaved: boolean) => void;
}

function FeaturedCard({ game, cardHeight, isSaved, onToggleSave }: FeaturedCardProps) {
  const playerLabel =
    game.minPlayers === game.maxPlayers
      ? `${game.minPlayers} player${game.minPlayers === 1 ? "" : "s"}`
      : `${game.minPlayers}-${game.maxPlayers} players`;

  return (
    <div className="w-full max-w-md snap-start shrink-0" style={{ height: cardHeight ?? "80vh" }}>
      <div className="relative h-full rounded-2xl overflow-hidden bg-muted">
        {game.coverImageUrl ? (
          <img
            src={game.coverImageUrl}
            alt={game.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <CoverPlaceholder title={game.title} />
        )}

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />

        <div className="absolute top-3 right-3 z-20">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave(game.id, isSaved);
            }}
            className="size-9 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/50"
          >
            <Heart
              className={cn(
                "w-5 h-5 transition-colors",
                isSaved ? "fill-red-500 text-red-500" : "text-white",
              )}
            />
          </Button>
        </div>

        {/* Content */}
        <div className="absolute bottom-0 left-0 right-0 p-5 flex flex-col gap-3">
          <CardMeta game={game} playerLabel={playerLabel} />

          <Button asChild size="lg" className="w-full rounded-xl">
            <Link to="/discover/play/$gameId" params={{ gameId: String(game.id) }}>
              <Play className="w-4 h-4 mr-2" />
              Play Now
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

interface CardMetaProps {
  game: Game;
  playerLabel: string;
}

function CardMeta({ game, playerLabel }: CardMetaProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold text-white leading-tight">{game.title}</h2>
      {game.subtitle && <p className="text-sm text-white/80 line-clamp-2">{game.subtitle}</p>}
      <div className="flex items-center gap-3 text-xs text-white/70">
        <span className="flex items-center gap-1">
          <Users className="w-3.5 h-3.5" />
          {playerLabel}
        </span>
        {game.estimatedDurationMinutes && (
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {game.estimatedDurationMinutes} min
          </span>
        )}
        {game.ownerUsername && <CreatorBadge game={game} />}
      </div>
    </div>
  );
}

interface CreatorBadgeProps {
  game: Game;
}

function CreatorBadge({ game }: CreatorBadgeProps) {
  return (
    <span className="flex items-center gap-1">
      <Avatar className="w-4 h-4">
        {game.ownerAvatarUrl && <AvatarImage src={game.ownerAvatarUrl} />}
        <AvatarFallback className="text-[8px]">
          {game.ownerUsername?.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      {game.ownerUsername}
    </span>
  );
}

interface CoverPlaceholderProps {
  title: string;
}

function CoverPlaceholder({ title }: CoverPlaceholderProps) {
  const hash = title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const hue = hash % 360;

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{
        background: `linear-gradient(135deg, hsl(${hue}, 60%, 40%), hsl(${(hue + 60) % 360}, 50%, 30%))`,
      }}
    >
      <span className="text-6xl font-bold text-white/20">{title.charAt(0).toUpperCase()}</span>
    </div>
  );
}
