import { requestExpandedMode } from "@devvit/web/client";
import { useEffect, useState } from "react";
import type { InitResponse, GameStatsResponse } from "../../shared/types/api";

import redditSaysStyles from "../../../../loom/src/games/reddit-says/client/styles.css?inline";
import knowledgeKeepersStyles from "../../../../loom/src/games/knowledge-keepers/client/styles.css?inline";
import buildingTheNexusStyles from "../../../../loom/src/games/building-the-nexus/client/styles.css?inline";
import punchOutStyles from "../../../../loom/src/games/punch-out/client/styles.css?inline";
import make67Styles from "../../../../loom/src/games/make-67/client/styles.css?inline";
import stonkMarketStyles from "../../../../loom/src/games/stonk-market/client/styles.css?inline";
import biggestAHStyles from "../../../../loom/src/games/biggest-ah/client/styles.css?inline";

const GAME_STYLES: Record<string, string> = {
  "loom-reddit-says": redditSaysStyles,
  "reddit-says": redditSaysStyles,
  "loom-knowledge-keepers": knowledgeKeepersStyles,
  "sleeping-thistle-rotunda": knowledgeKeepersStyles,
  "loom-building-the-nexus": buildingTheNexusStyles,
  "timeless-driftwood-hollow": buildingTheNexusStyles,
  "loom-punch-out": punchOutStyles,
  "restless-slate-tower": punchOutStyles,
  "loom-make-67": make67Styles,
  "frozen-crystal-bower": make67Styles,
  "loom-stonk-market": stonkMarketStyles,
  "hollow-glass-hall": stonkMarketStyles,
  "loom-biggest-ah": biggestAHStyles,
  "biggest-ah": biggestAHStyles,
};

const ANIMATION_CLASS_MAP: Record<string, string> = {
  none: "",
  wiggle: "animate-wiggle",
  bounce: "animate-bounce",
  pulse: "animate-pulse",
};

function getAnimationClass(animation: string | undefined): string | undefined {
  if (!animation) return undefined;
  return ANIMATION_CLASS_MAP[animation];
}

export function SplashScreen() {
  const [initResult, setInitResult] = useState<InitResponse | null>(null);
  const [gameStats, setGameStats] = useState<GameStatsResponse | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const init = async () => {
      setIsInitializing(true);
      try {
        let data: InitResponse | null = null;
        let lastError: Error | null = null;

        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            const res = await fetch("/api/init");
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}`);
            }
            data = await res.json() as InitResponse;
            break;
          } catch (err) {
            lastError = err instanceof Error ? err : new Error("Failed to init");
            if (attempt < 2) {
              await new Promise((resolve) => setTimeout(resolve, 400));
            }
          }
        }

        if (data) {
          setInitResult(data);
          // Fetch game stats in parallel (don't block on it)
          if (data.gameSlug) {
            fetch(`/api/game-stats?gameSlug=${encodeURIComponent(data.gameSlug)}`)
              .then((res) => res.ok ? res.json() : null)
              .then((stats) => setGameStats(stats))
              .catch(() => {});
          }
        } else {
          throw lastError ?? new Error("Failed to init");
        }
      } catch (err) {
        console.error("Failed to init:", err);
        setInitResult(null);
      } finally {
        setIsInitializing(false);
      }
    };
    void init();
  }, []);

  const handlePlay = async (event: React.MouseEvent<HTMLButtonElement>) => {
    // Check if we're in local development (not in Reddit Devvit environment)
    const isLocalDev = typeof window !== "undefined" && 
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    
    if (isLocalDev) {
      // In local dev, just navigate to the game page
      window.location.href = "/index.html";
      return;
    }

    // In Reddit Devvit environment, use requestExpandedMode
    try {
      await requestExpandedMode(event.nativeEvent as PointerEvent, "game");
    } catch (error) {
      console.error("Failed to enter expanded mode:", error);
    }
  };

  if (isInitializing) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6 bg-white">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  const buttonAnimationClass = getAnimationClass(initResult?.startScreenConfig?.buttonAnimation);

  const gameStyles = initResult?.gameSlug ? GAME_STYLES[initResult.gameSlug] : undefined;
  const chromeColor = initResult?.backgroundColor ?? "var(--game-header)";

  return (
    <div
      className="loom-mweb-root flex flex-col min-h-screen overflow-hidden"
      style={{ backgroundColor: chromeColor }}
    >
      {gameStyles && <style>{gameStyles}</style>}
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>

      {/* Cover art */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
        {initResult?.coverImageUrl ? (
          <img
            src={initResult.coverImageUrl}
            alt={initResult.gameTitle ?? ""}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <span
            className="text-lg text-white/20 text-center px-4 leading-tight"
            style={{ fontFamily: '"Bungee", sans-serif' }}
          >
            {initResult?.gameTitle ?? ""}
          </span>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0" style={{ backgroundColor: chromeColor }}>
        <div className="p-4" style={{
          background: "rgba(255,255,255,0.15)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          borderTop: "1px solid rgba(255,255,255,0.2)",
        }}>
          {initResult?.gameTitle && (
            <h3
              className="text-lg font-semibold text-white leading-tight line-clamp-2"
              style={{ fontFamily: '"Bungee", sans-serif' }}
            >
              {initResult.gameTitle}
            </h3>
          )}
          {initResult?.subtitle && (
            <p className="text-sm text-white/70 leading-snug line-clamp-2 mt-1">
              {initResult.subtitle}
            </p>
          )}

          {!initResult?.gameSlug ? (
            <div className="mt-3 text-sm text-red-300 text-center">
              Failed to load game. Please refresh.
            </div>
          ) : (
            <button
              type="button"
              onClick={handlePlay}
              className={`mt-3 w-full py-3 rounded-lg text-lg text-white cursor-pointer transition-all duration-200 hover:opacity-70 hover:scale-[1.03] hover:brightness-110 active:scale-[0.98] ${buttonAnimationClass ?? ""}`}
              style={{
                backgroundColor: "color-mix(in srgb, var(--game-button) 75%, white)",
                fontFamily: '"Bungee", sans-serif',
                backgroundImage: "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.15) 50%, transparent 75%)",
                backgroundSize: "200% 100%",
                animation: "shimmer 2.5s ease-in-out infinite",
              }}
            >
              Play
            </button>
          )}

          {/* High score */}
          <div className="mt-4">
            <TopScore gameStats={gameStats} />
          </div>
        </div>
      </div>
    </div>
  );
}

function TopScore({ gameStats }: { gameStats: GameStatsResponse | null }) {
  const topPlayer = gameStats?.topPlayer;

  if (!topPlayer) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-semibold text-white">High Score:</span>
      <span className="text-base">🥇</span>
      {topPlayer.avatarDataUrl && (
        <img
          src={topPlayer.avatarDataUrl}
          alt=""
          className="w-6 h-6 rounded-full"
        />
      )}
      <span className="text-xs text-white/80 truncate max-w-[160px]">
        {topPlayer.username ?? "Anonymous"}
      </span>
      <span className="text-xs text-white font-semibold">
        {topPlayer.score.toLocaleString()}
      </span>
    </div>
  );
}

