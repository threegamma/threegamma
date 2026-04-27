import type { PuzzleFeedItem } from "@fifth-door/schemas";
import { Link } from "@tanstack/react-router";
import { Check, Clock, Flag, Heart, Info, MoreHorizontal, Swords } from "lucide-react";
import React from "react";
import { GameInfoTile } from "@/components/GameInfoTile";
import { ReportGameModal } from "@/components/loom-app/ReportGameModal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDailyGameEligibility } from "@/hooks/useDailyGameEligibility";
import { copyChallengeLinkToClipboard } from "@/lib/challenge";
import {
  getSecondsToNextEasternDay as getSecondsToNextEasternDayFromNow,
  getTodayEasternDate,
} from "@/lib/date";
import { cn } from "@/lib/utils";

export const TILE_COLORS = [
  "#074030",
  "#1857fa",
  "#ec5027",
  "#f59e00",
  "#5211dc",
  "#31ad49",
  "#db3553",
  "#d946a8",
  "#0d9488",
  "#0284c7",
  "#65a30d",
  "#e11d48",
  "#4338ca",
  "#666666",
];

function getTileChromeColor(color?: string | null) {
  return color ?? "#074030";
}

function getTileFallbackArtworkColor(color?: string | null) {
  const baseColor = color ?? "#074030";
  return `color-mix(in srgb, ${baseColor} 58%, white)`;
}

export interface TilePlaceholderProps {
  title: string;
  className?: string;
  backgroundColor?: string | null;
}

export function TilePlaceholder({ title, className, backgroundColor }: TilePlaceholderProps) {
  const hash = title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const color = backgroundColor ?? TILE_COLORS[hash % TILE_COLORS.length];

  return (
    <div
      className={cn(
        "absolute inset-0 flex items-center justify-center group-hover:scale-105 transition-transform duration-300",
        className,
      )}
      style={{ background: color }}
    >
      <span className="text-sm font-heading text-white/30 text-center px-3 leading-tight">
        {title}
      </span>
    </div>
  );
}

interface GameTileProps {
  item: PuzzleFeedItem;
  onToggleSave?: (gameId: number, currentlySaved: boolean) => void;
  className?: string;
  to?: "/discover/play/$gameId";
}

export function GameTile({
  item,
  onToggleSave,
  className,
  to = "/discover/play/$gameId",
}: GameTileProps) {
  const [showInfo, setShowInfo] = React.useState(false);
  const [showReportModal, setShowReportModal] = React.useState(false);
  const todayEastern = React.useMemo(() => getTodayEasternDate(), []);
  const isDaily = item.playStyle === "daily";
  const { data: eligibility } = useDailyGameEligibility(item.id, todayEastern, isDaily);
  const hasPlayedToday = isDaily && (eligibility?.hasPlayed ?? false);
  const isMatchCompleted = hasPlayedToday && eligibility?.matchStatus === "completed";
  const isMatchInProgress = hasPlayedToday && !isMatchCompleted;
  const secondsToNextPuzzle = useSecondsToNextEasternDay(isMatchCompleted);

  return (
    <div
      className={cn(
        "relative shrink-0 w-54 md:w-66 aspect-[3/4.4] rounded-xl group shadow-md [perspective:1200px]",
        className,
      )}
    >
      <div
        className="relative w-full h-full transition-transform duration-500 [transform-style:preserve-3d]"
        style={{ transform: showInfo ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-xl bg-muted [backface-visibility:hidden]",
            showInfo ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          <Link to={to} params={{ gameId: String(item.id) }} className="absolute inset-0">
            <TileArtwork
              title={item.title}
              coverImageUrl={item.coverImageUrl ?? null}
              chromeColor={item.chromeColor ?? null}
            />
          </Link>

          <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
            {onToggleSave && (
              <SaveButton
                isSaved={item.isSaved}
                onClick={() => onToggleSave(item.id, item.isSaved)}
              />
            )}
            <TileMenu
              gameId={item.id}
              onShowInfo={() => setShowInfo(true)}
              onShowReport={() => setShowReportModal(true)}
            />
          </div>

          {(item.isCompleted || isMatchCompleted) && (
            <CompletedOverlay
              score={item.lastScore}
              nextPuzzleCountdown={isMatchCompleted ? formatCountdown(secondsToNextPuzzle) : null}
            />
          )}

          {isMatchInProgress && <InProgressOverlay />}

          <ChromeBar item={item} />
        </div>

        <div
          className={cn(
            "absolute inset-0 overflow-hidden rounded-xl [backface-visibility:hidden]",
            showInfo ? "pointer-events-auto" : "pointer-events-none",
          )}
          style={{ transform: "rotateY(180deg)" }}
        >
          <GameInfoTile
            item={item}
            onClose={() => setShowInfo(false)}
            onToggleSave={() => onToggleSave?.(item.id, item.isSaved)}
          />
        </div>
      </div>
      <ReportGameModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        gameId={item.id}
        onReportSubmitted={() => setShowReportModal(false)}
      />
    </div>
  );
}

interface TileArtworkProps {
  title: string;
  coverImageUrl?: string | null;
  chromeColor?: string | null;
}

function TileArtwork({ title, coverImageUrl, chromeColor }: TileArtworkProps) {
  const [imageError, setImageError] = React.useState(false);
  const showImage = coverImageUrl && !imageError;

  if (!showImage) {
    return <TileFallbackArtwork title={title} chromeColor={chromeColor} />;
  }

  return (
    <>
      <img
        src={coverImageUrl}
        alt={title}
        className="absolute inset-0 w-full h-full object-cover"
        onError={() => setImageError(true)}
      />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent" />
    </>
  );
}

interface TileFallbackArtworkProps {
  title: string;
  chromeColor?: string | null;
}

function TileFallbackArtwork({ title, chromeColor }: TileFallbackArtworkProps) {
  const hash = title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const baseColor = getTileFallbackArtworkColor(
    chromeColor ?? TILE_COLORS[hash % TILE_COLORS.length],
  );

  return (
    <div
      className="absolute inset-x-0 top-0 bottom-40 overflow-hidden"
      style={{ background: baseColor }}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.06) 40%, rgba(255, 255, 255, 0.02) 100%)",
        }}
      />
      <div className="absolute inset-0 border-b border-white/10" />
      <div className="absolute -top-10 -right-6 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute -bottom-6 -left-8 h-24 w-24 rounded-full bg-black/10 blur-xl" />
      <div className="absolute inset-0 flex items-center justify-center px-4 text-center">
        <span className="text-sm font-heading text-white/45 leading-tight">{title}</span>
      </div>
    </div>
  );
}

function ChromeBar({ item }: { item: PuzzleFeedItem }) {
  const hasMetadata = item.tags.length > 0 || item.estimatedDurationMinutes != null;

  return (
    <div
      className="absolute bottom-0 left-0 right-0 pointer-events-none flex h-40 flex-col p-3"
      style={{ backgroundColor: getTileChromeColor(item.chromeColor) }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
        <h3 className="text-sm font-display font-semibold text-white leading-tight line-clamp-2">
          {item.title}
        </h3>
        {item.subtitle && (
          <p className="text-xs text-white/70 leading-snug line-clamp-3">{item.subtitle}</p>
        )}
        {hasMetadata && (
          <div className="flex items-center gap-1.5 overflow-hidden">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white/80"
              >
                {tag}
              </span>
            ))}
            {item.estimatedDurationMinutes && (
              <span className="flex shrink-0 items-center gap-0.5 text-xs text-white/70">
                <Clock className="h-3 w-3" />
                {item.estimatedDurationMinutes}m
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-auto shrink-0 flex items-center gap-1 text-xs text-white/60">
        {item.ownerUsername ? (
          <>
            <Avatar className="w-4 h-4 shrink-0">
              {item.ownerAvatarUrl && <AvatarImage src={item.ownerAvatarUrl} />}
              <AvatarFallback className="text-[8px]">
                {item.ownerUsername.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">{item.ownerUsername}</span>
          </>
        ) : (
          <span className="truncate">&nbsp;</span>
        )}
      </div>
    </div>
  );
}

interface TileMenuProps {
  gameId: number;
  onShowInfo: () => void;
  onShowReport: () => void;
}

function TileMenu({ gameId, onShowInfo, onShowReport }: TileMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="size-9 rounded-full bg-black/30 text-white backdrop-blur-sm hover:bg-black/50 hover:text-white"
          aria-label="Open game menu"
        >
          <MoreHorizontal className="w-5 h-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => copyChallengeLinkToClipboard(gameId, true)}
          className="cursor-pointer"
        >
          <Swords className="w-4 h-4" />
          <span>Copy challenge link</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onShowInfo} className="cursor-pointer">
          <Info className="w-4 h-4" />
          <span>Info</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onShowReport} className="cursor-pointer">
          <Flag className="w-4 h-4" />
          <span>Report</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function useSecondsToNextEasternDay(enabled: boolean): number {
  const [remainingSeconds, setRemainingSeconds] = React.useState(() =>
    getSecondsToNextEasternDayFromNow(),
  );

  React.useEffect(() => {
    if (!enabled) return;

    const interval = window.setInterval(() => {
      setRemainingSeconds(getSecondsToNextEasternDayFromNow());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [enabled]);

  return remainingSeconds;
}

function formatCountdown(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

interface SaveButtonProps {
  isSaved: boolean;
  onClick: () => void;
}

function SaveButton({ isSaved, onClick }: SaveButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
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
  );
}

function InProgressOverlay() {
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-500/90 backdrop-blur-sm text-white text-sm font-medium whitespace-nowrap">
      <Clock className="w-4 h-4 shrink-0" />
      <span className="whitespace-nowrap">In progress</span>
    </div>
  );
}

function CompletedOverlay({
  score,
  nextPuzzleCountdown,
}: {
  score?: number | null;
  nextPuzzleCountdown?: string | null;
}) {
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 px-6 py-3 rounded-2xl bg-green-500/90 backdrop-blur-sm text-white text-base font-medium">
      <div className="flex items-center gap-2">
        <Check className="w-6 h-6" />
        {score != null ? `Score: ${score}` : "Completed"}
      </div>
      {nextPuzzleCountdown && (
        <div className="text-xs text-white/90">Next puzzle in {nextPuzzleCountdown}</div>
      )}
    </div>
  );
}
