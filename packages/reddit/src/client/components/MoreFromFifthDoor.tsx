import { useEffect, useState } from "react";
import { DISCORD_URL, FEATURED_GAME_SLUGS, getGameUrl, getRedditPostUrl, MAIN_SITE_URL } from "../constants/links";
import { AnalyticsEvents, CTALinkType, trackEvent } from "../utils/analytics";
import { safeNavigateTo } from "../utils/navigation";
import { LogoIcon } from "./Logo";

interface RecommendedGame {
  slug: string;
  title: string;
  subredditName: string | null;
  postId: string | null;
}

interface MoreFromFifthDoorProps {
  gameSlug: string;
  userId?: string | null;
}

export function MoreFromFifthDoor({ gameSlug, userId }: MoreFromFifthDoorProps) {
  const [games, setGames] = useState<RecommendedGame[]>([]);

  useEffect(() => {
    if (FEATURED_GAME_SLUGS.length === 0) {
      return;
    }

    const fetchGames = async () => {
      try {
        const res = await fetch(
          `/api/games/recommended?slugs=${encodeURIComponent(FEATURED_GAME_SLUGS.join(","))}`,
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        setGames(data.games || []);
      } catch (err) {
        console.error("Failed to fetch recommended games:", err);
      }
    };

    void fetchGames();
  }, []);

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
      {/* Header with Logo */}
      <div className="px-4 py-3 border-b border-gray-100">
        <h4 className="text-base font-bold text-gray-900 flex items-center justify-center gap-1.5">
          <LogoIcon />
          More from FifthDoor
          <InfoTooltip text="This game was made on FifthDoor. Visit our site to play more or make your own!" />
        </h4>
      </div>

      <div className="p-3 space-y-3">
        {/* CTA Buttons */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              trackEvent(AnalyticsEvents.CTA_CLICKED, userId, {
                linkType: CTALinkType.MAIN_SITE,
                gameSlug,
              });
              safeNavigateTo(MAIN_SITE_URL);
            }}
            className="flex-1 px-3 py-2.5 bg-brand-primary text-white rounded-lg text-sm font-medium hover:opacity-90 transition-colors shadow-sm"
          >
            Visit FifthDoor
          </button>
          <button
            type="button"
            onClick={() => {
              trackEvent(AnalyticsEvents.CTA_CLICKED, userId, {
                linkType: CTALinkType.DISCORD,
                gameSlug,
              });
              safeNavigateTo(DISCORD_URL);
            }}
            className="flex-1 px-3 py-2.5 bg-[#5865F2] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-colors shadow-sm flex items-center justify-center gap-1.5"
          >
            <DiscordIcon />
            Join our Discord
          </button>
        </div>

        {/* Game Cards */}
        {games.length > 0 && (
          <div>
            <h5 className="text-xs font-semibold text-gray-500 mb-2">Recommended Games</h5>
            <div className="grid grid-cols-3 gap-2">
              {games.map((game) => {
                const hasRedditPost = game.subredditName && game.postId;
                const url = hasRedditPost
                  ? getRedditPostUrl(game.subredditName!, game.postId!)
                  : getGameUrl(game.slug);
                return (
                  <RecommendedGameCard
                    key={game.slug}
                    title={game.title}
                    isReddit={!!hasRedditPost}
                    onClick={() => {
                      trackEvent(AnalyticsEvents.CTA_CLICKED, userId, {
                        linkType: CTALinkType.RECOMMENDED_GAME,
                        gameSlug,
                        clickedGameSlug: game.slug,
                      });
                      safeNavigateTo(url);
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface RecommendedGameCardProps {
  title: string;
  isReddit: boolean;
  onClick: () => void;
}

function RecommendedGameCard({ title, isReddit, onClick }: RecommendedGameCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative overflow-hidden rounded-lg bg-gradient-to-br from-brand-primary/10 to-brand-primary/5 border border-gray-200 hover:border-brand-primary/40 transition-all hover:shadow-md"
    >
      <div className="absolute top-1 right-1">
        {isReddit ? <RedditIcon /> : <ExternalLinkIcon />}
      </div>
      <div className="p-2 flex flex-col items-center justify-center min-h-[64px]">
        <span className="text-[11px] font-semibold text-gray-800 text-center leading-tight line-clamp-2">
          {title}
        </span>
        <span className="text-[10px] text-brand-primary font-medium mt-1">
          Play →
        </span>
      </div>
    </button>
  );
}

interface InfoTooltipProps {
  text: string;
}

function InfoTooltip({ text }: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-4 h-4 rounded-full transition-colors flex items-center justify-center text-xs font-bold ${
          isOpen ? "bg-gray-400 text-white" : "bg-gray-200 text-gray-500 hover:bg-gray-300 hover:text-gray-600"
        }`}
        aria-label="More information"
        aria-expanded={isOpen}
      >
        ?
      </button>
      {isOpen && (
        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-48 p-2 bg-gray-900 text-white text-xs rounded-lg shadow-lg z-10">
          {text}
          <div className="absolute left-1/2 -translate-x-1/2 -top-1 w-2 h-2 bg-gray-900 rotate-45" />
        </div>
      )}
    </div>
  );
}

function DiscordIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function RedditIcon() {
  return (
    <svg
      className="w-3.5 h-3.5 text-[#FF4500]"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      className="w-3 h-3 text-brand-primary"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}
