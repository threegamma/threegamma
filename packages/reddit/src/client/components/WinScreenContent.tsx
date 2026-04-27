import { useState } from "react";
import type { UserSettings } from "../../shared/types/api";
import { Leaderboard } from "./Leaderboard";
import { PreviousDaysLinks } from "./PreviousDaysLinks";

interface WinScreenContentProps {
  gameSlug: string;
  currentUserId?: string | null;
  date?: string | undefined;
  userSettings?: UserSettings | undefined;
}

export function WinScreenContent({
  gameSlug,
  currentUserId,
  date,
  userSettings,
}: WinScreenContentProps) {
  const [isOptedIn, setIsOptedIn] = useState(userSettings?.showInLeaderboard ?? false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleToggle = async () => {
    if (!currentUserId || isUpdating) return;

    const newValue = !isOptedIn;
    setIsUpdating(true);

    try {
      const response = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUserId, showInLeaderboard: newValue }),
      });

      if (response.ok) {
        setIsOptedIn(newValue);
        setRefreshKey((k) => k + 1);
      } else {
        console.error("Failed to update setting:", await response.text());
      }
    } catch (err) {
      console.error("Failed to update setting:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="w-full max-w-4xl">
      <Leaderboard
        key={refreshKey}
        gameSlug={gameSlug}
        currentUserId={currentUserId ?? null}
        date={date}
        refresh
      />

      {/* Leaderboard opt-in toggle */}
      <div className="mt-3 flex items-center justify-center gap-2">
        <span
          className="text-sm"
          style={{ color: "var(--game-text-on-primary)" }}
        >
          Show in Leaderboard
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isOptedIn}
          onClick={handleToggle}
          disabled={isUpdating || !currentUserId}
          className={`
            relative inline-flex h-6 w-11 items-center rounded-full transition-colors
            ${isOptedIn ? "bg-green-500" : "bg-gray-300"}
            ${isUpdating || !currentUserId ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
          `}
        >
          <span
            className={`
              inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm
              ${isOptedIn ? "translate-x-6" : "translate-x-1"}
            `}
          />
        </button>
      </div>

      {date && (
        <div className="mt-4">
          <PreviousDaysLinks
            gameSlug={gameSlug}
            currentDate={date}
            userId={currentUserId ?? null}
          />
        </div>
      )}
    </div>
  );
}
