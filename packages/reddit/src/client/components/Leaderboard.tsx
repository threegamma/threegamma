import { useEffect, useState } from "react";

interface LeaderboardEntry {
  userId: string;
  username: string | null;
  avatarUrl: string | null;
  rank: number;
  bestTime?: number | null;
  highScore?: number;
  lowScore?: number;
  avgScore?: number;
  attempts?: number;
  wins?: number;
  losses?: number;
  totalMatches?: number;
  winRate?: number;
  totalAttempts?: number;
}

interface LeaderboardProps {
  gameSlug: string;
  currentUserId?: string | null;
  date?: string | undefined;
  /** When true, forces a cache refresh (use after game completion) */
  refresh?: boolean;
  /** Maximum number of entries to display (still fetches full amount for caching) */
  maxDisplay?: number;
  /** When true, shows the snoo image on top of the leaderboard (for splash screen) */
  showSnooOnTop?: boolean;
}

export function Leaderboard({ gameSlug, currentUserId, date, refresh = false, maxDisplay, showSnooOnTop = false }: LeaderboardProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const dateParam = date ? `&date=${encodeURIComponent(date)}` : "";
        const refreshParam = refresh ? "&refresh=true" : "";
        const res = await fetch(
          `/api/leaderboard?gameSlug=${encodeURIComponent(gameSlug)}&limit=10${dateParam}${refreshParam}`,
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        setLeaderboard(data);
      } catch (err) {
        console.error("Failed to fetch leaderboard:", err);
        setError(err instanceof Error ? err.message : "Failed to load leaderboard");
      } finally {
        setIsLoading(false);
      }
    };

    void fetchLeaderboard();
  }, [gameSlug, date, refresh]);

  if (isLoading) {
    return (
      <div className="relative w-full max-w-2xl overflow-visible">
        {showSnooOnTop && (
          <img
            src="/snoo_m.png"
            alt="Snoo"
            className="absolute"
            style={{ 
              maxWidth: "200px", 
              maxHeight: "100px", 
              top: "-76px",
              left: "0px",
              zIndex: 0
            }}
          />
        )}
        <h3 className="text-sm font-semibold mb-1 text-center" style={{ color: "var(--game-text-on-primary)" }}>Leaderboard</h3>
        <div className="p-4 bg-gray-50 rounded-lg">
          <div className="text-center text-gray-600">Loading leaderboard...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative w-full max-w-2xl overflow-visible">
        {showSnooOnTop && (
          <img
            src="/snoo_m.png"
            alt="Snoo"
            className="absolute"
            style={{ 
              maxWidth: "200px", 
              maxHeight: "100px", 
              top: "-76px",
              left: "0px",
              zIndex: 0
            }}
          />
        )}
        <h3 className="text-sm font-semibold mb-1 text-center" style={{ color: "var(--game-text-on-primary)" }}>Leaderboard</h3>
        <div className="p-4 bg-red-50 rounded-lg">
          <div className="text-sm text-red-600">Failed to load leaderboard: {error}</div>
        </div>
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <div className="relative w-full max-w-2xl overflow-visible">
        {showSnooOnTop && (
          <img
            src="/snoo_m.png"
            alt="Snoo"
            className="absolute"
            style={{ 
              maxWidth: "200px", 
              maxHeight: "100px", 
              top: "-76px",
              left: "0px",
              zIndex: 0
            }}
          />
        )}
        <h3 className="text-sm font-semibold mb-1 text-center" style={{ color: "var(--game-text-on-primary)" }}>Leaderboard</h3>
        <div className="p-4 bg-gray-50 rounded-lg">
          <div className="text-center text-gray-600">
            No leaderboard data yet. Be the first to play!
          </div>
        </div>
      </div>
    );
  }

  // Determine which columns to show based on the data
  const hasHighScore = leaderboard.some((entry) => entry.highScore !== undefined);
  const hasLowScore = leaderboard.some((entry) => entry.lowScore !== undefined);
  const hasWins = leaderboard.some((entry) => entry.wins !== undefined);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="relative w-full max-w-2xl overflow-visible">
      {showSnooOnTop && (
        <img
          src="/snoo_m.png"
          alt="Snoo"
          className="absolute"
          style={{ 
            maxWidth: "200px", 
            maxHeight: "100px", 
            top: "-76px",
            left: "0px",
            zIndex: 0
          }}
        />
      )}
      <h3 className="text-sm font-semibold mb-1 text-center" style={{ color: "var(--game-text-on-primary)" }}>Leaderboard</h3>
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden relative z-10 text-gray-900">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                Rank
              </th>
              <th className="px-2 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                Player
              </th>
              {(hasHighScore || hasLowScore) && (
                <>
                  <th className="px-2 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Score
                  </th>
                  <th className="px-2 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Time
                  </th>
                </>
              )}
              {!hasHighScore && !hasLowScore && hasWins && (
                <>
                  <th className="px-2 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Wins
                  </th>
                  <th className="px-2 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Win Rate
                  </th>
                  <th className="px-2 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                    Best Time
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {(maxDisplay ? leaderboard.slice(0, maxDisplay) : leaderboard).map((entry) => {
              const isCurrentUser = currentUserId && entry.userId === currentUserId;
              return (
                <tr
                  key={entry.userId}
                  className={isCurrentUser ? "bg-green-50 border-l-4 border-l-green-500" : ""}
                >
                  <td className="px-2 py-2 text-xs font-medium">
                    {entry.rank === 1
                      ? "🥇"
                      : entry.rank === 2
                        ? "🥈"
                        : entry.rank === 3
                          ? "🥉"
                          : `#${entry.rank}`}
                  </td>
                  <td className="px-2 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      {entry.avatarUrl && (
                        <img
                          src={entry.avatarUrl}
                          alt={entry.username || "Anonymous"}
                          className="h-6 w-6 rounded-full"
                        />
                      )}
                      <span className={isCurrentUser ? "text-gray-900 font-medium" : "text-gray-700"}>{entry.username || "Anonymous"}</span>
                    </div>
                  </td>
                  {(hasHighScore || hasLowScore) && (
                    <>
                      <td className="px-2 py-2 text-sm text-right font-semibold text-gray-900">
                        {(entry.highScore ?? entry.lowScore)?.toLocaleString() ?? "—"}
                      </td>
                      <td className="px-2 py-2 text-sm text-right text-gray-500">
                        {entry.bestTime ? formatTime(entry.bestTime) : "—"}
                      </td>
                    </>
                  )}
                  {!hasHighScore && !hasLowScore && hasWins && (
                    <>
                      <td className="px-2 py-2 text-sm text-right">{entry.wins ?? 0}</td>
                      <td className="px-2 py-2 text-sm text-right">
                        {entry.winRate ? `${(entry.winRate * 100).toFixed(1)}%` : "—"}
                      </td>
                      <td className="px-2 py-2 text-sm text-right text-gray-500">
                        {entry.bestTime ? formatTime(entry.bestTime) : "—"}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
