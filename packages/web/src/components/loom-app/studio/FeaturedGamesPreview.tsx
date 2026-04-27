import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import React from "react";

import { Button } from "@/components/ui/button";
import { orpc } from "@/lib/api";
import { GamePlayer } from "../GamePlayer";

interface FeaturedGamesPreviewProps {
  hasStartedBuilding?: boolean;
}

/**
 * Featured games preview - shows playable featured games in the studio preview panel
 * while the user's game is being built. Uses GamePlayer for consistent game rendering.
 */
export function FeaturedGamesPreview({ hasStartedBuilding = false }: FeaturedGamesPreviewProps) {
  const { data: featuredGames = [], isLoading: loadingGames } = useQuery(
    orpc.games.listFeaturedGames.queryOptions({ input: { limit: 20 } }),
  );

  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const selectedGame = featuredGames.length > 0 ? featuredGames[selectedIndex] : null;

  const handlePrev = () => {
    if (featuredGames.length === 0) return;
    setSelectedIndex((i) => (i - 1 + featuredGames.length) % featuredGames.length);
  };

  const handleNext = () => {
    if (featuredGames.length === 0) return;
    setSelectedIndex((i) => (i + 1) % featuredGames.length);
  };

  if (loadingGames) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 flex items-center justify-center bg-background">
          <Loader2 className="w-8 h-8 text-muted-foreground/50 animate-spin" />
        </div>
      </div>
    );
  }

  if (featuredGames.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex-1 flex items-center justify-center bg-background">
          <div className="text-center p-8">
            <p className="text-muted-foreground text-sm">No games yet</p>
            <p className="text-muted-foreground/50 text-xs mt-1">
              Chat with the agent to start building
            </p>
          </div>
        </div>
      </div>
    );
  }

  const showArrows = featuredGames.length > 1;
  const bannerText = hasStartedBuilding
    ? "Your game is building. Try some popular games while you wait."
    : "Try some popular games for inspiration";

  const banner = (
    <div className="shrink-0 px-3 py-1.5 border-b border-border bg-brand-primary">
      <p className="text-sm text-white truncate">{bannerText}</p>
    </div>
  );

  return (
    <div className="h-full flex flex-col">
      {/* Game preview with nav arrows */}
      <div className="flex-1 min-h-0 relative">
        <GamePlayer
          key={selectedGame?.id}
          gameId={selectedGame?.id}
          slug={selectedGame?.slug}
          gameTitle={selectedGame?.title ?? undefined}
          minPlayers={selectedGame?.minPlayers ?? 1}
          maxPlayers={selectedGame?.maxPlayers ?? 1}
          leaderboardMode={selectedGame?.leaderboardMode}
          studioConfig={{ showStartScreen: true }}
          belowToolbarSlot={banner}
          embedded
        />

        {/* Left/right navigation arrows */}
        {showArrows && (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handlePrev}
              className="absolute left-2 top-1/2 z-10 size-8 -translate-y-1/2 rounded-full bg-background/80 hover:bg-background"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleNext}
              className="absolute right-2 top-1/2 z-10 size-8 -translate-y-1/2 rounded-full bg-background/80 hover:bg-background"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
