import { useEffect, useState } from "react";
import { AnalyticsEvents, CTALinkType, trackEvent } from "../utils/analytics";
import { safeNavigateTo } from "../utils/navigation";

interface PreviousDayPost {
  id: number;
  postId: string;
  date: string;
  gameSlug: string;
  platform: string;
  subredditName: string | null;
  createdAt: Date;
}

interface PreviousDaysLinksProps {
  gameSlug: string;
  currentDate: string;
  userId?: string | null;
}

function formatShortDate(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function PreviousDaysLinks({ gameSlug, currentDate, userId }: PreviousDaysLinksProps) {
  const [previousDays, setPreviousDays] = useState<PreviousDayPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPreviousDays = async () => {
      const params = new URLSearchParams({
        gameSlug,
        currentDate,
        limit: "5",
      });
      if (userId) {
        params.append("userId", userId);
      }
      const url = `/api/external-posts/previous?${params.toString()}`;
      try {
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        setPreviousDays(data);
      } catch (err) {
        console.error("Failed to fetch previous days:", err);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchPreviousDays();
  }, [gameSlug, currentDate, userId]);

  if (isLoading) {
    return (
      <div className="w-full bg-white/10 rounded-xl p-4">
        <h3 className="text-sm text-white font-semibold uppercase tracking-wide mb-3 text-center">
          Play Previous
        </h3>
        <div className="flex flex-wrap gap-2 justify-center">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 w-16 bg-white/10 animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (previousDays.length === 0) return null;

  const getPostUrl = (post: PreviousDayPost): string => {
    if (post.platform === "reddit" && post.subredditName) {
      return `https://reddit.com/r/${post.subredditName}/comments/${post.postId}`;
    }
    return `#`;
  };

  return (
    <div className="w-full bg-white/10 rounded-xl p-4">
      <h3 className="text-sm text-white font-semibold uppercase tracking-wide mb-3 text-center">
        Play Previous
      </h3>
      <div className="flex flex-wrap gap-2 justify-center">
        {previousDays.map((post) => (
          <button
            key={post.id}
            type="button"
            onClick={() => {
              trackEvent(AnalyticsEvents.CTA_CLICKED, userId, {
                linkType: CTALinkType.PREVIOUS_DAY,
                gameSlug,
                clickedPostId: post.postId,
              });
              safeNavigateTo(getPostUrl(post));
            }}
            className="h-auto rounded-lg px-3 py-2 bg-white/15 text-white text-sm hover:bg-white/25 transition-colors"
          >
            {formatShortDate(post.date)}
          </button>
        ))}
      </div>
    </div>
  );
}
