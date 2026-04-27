import { HowToPlayPanel } from "@fifth-door/loom-renderer";
import type { PuzzleFeedItem } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

interface GameInfoTileProps {
  item: PuzzleFeedItem;
  onClose: () => void;
  onToggleSave?: () => void;
}

const DEFAULT_CHROME_COLOR = "#074030";

export function GameInfoTile({ item, onClose, onToggleSave }: GameInfoTileProps) {
  const { data: game, isLoading } = useQuery({
    ...orpc.games.getById.queryOptions({ input: { id: item.id } }),
    staleTime: 5 * 60 * 1000,
  });

  const chromeColor = item.chromeColor ?? DEFAULT_CHROME_COLOR;

  const ruleImages: (string | undefined)[] = [undefined, undefined, undefined];

  return (
    <div className="relative h-full w-full p-4 text-white" style={{ backgroundColor: chromeColor }}>
      {onToggleSave && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleSave();
          }}
          className="absolute top-3 right-3 z-20 size-9 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/50"
        >
          <Heart
            className={cn(
              "w-5 h-5 transition-colors",
              item.isSaved ? "fill-red-500 text-red-500" : "text-white",
            )}
          />
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClose}
        className="absolute top-14 right-3 z-20 size-9 rounded-full bg-black/30 text-white backdrop-blur-sm hover:bg-black/50 hover:text-white"
        aria-label="Back to game"
      >
        <ArrowLeft className="w-5 h-5" />
      </Button>

      <div className="relative z-10 h-full flex flex-col justify-end p-3">
        <h3 className="text-lg font-display font-semibold leading-tight">{item.title}</h3>
        {isLoading && !game ? (
          <div className="mt-2 space-y-2">
            <div className="h-3 w-24 rounded bg-white/25" />
            <div className="h-2.5 w-full rounded bg-white/20" />
            <div className="h-2.5 w-5/6 rounded bg-white/20" />
          </div>
        ) : (
          <HowToPlayPanel
            quickRules={game?.gameDescription?.gameplay}
            winCondition={game?.gameDescription?.end}
            ruleImageUrls={ruleImages}
            className="mt-2"
            headingClassName="text-xs font-semibold uppercase tracking-wide text-white/90"
            listClassName="mt-1 space-y-1"
            itemClassName="text-xs text-white/90 leading-snug"
            bulletClassName="mt-1 h-1.5 w-1.5 rounded-full bg-white/80 shrink-0"
            imageClassName="mt-1.5 ml-3.5 block w-[calc(100%-0.875rem)] max-w-full h-16 rounded-sm object-contain"
            winClassName="mt-2 text-xs text-white"
          />
        )}
      </div>
    </div>
  );
}
