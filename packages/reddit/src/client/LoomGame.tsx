import {
  GameMenuDrawer,
  VictoryScreen,
  type SerializedGameState,
} from "@fifth-door/loom-renderer";
import React from "react";
import type { ActiveMatchResponse, UserSettings } from "../shared/types/api";
import { ReactGameHost } from "./ReactGameHost";
import { RulesModal } from "./components/RulesModal";
import { WinScreenContent } from "./components/WinScreenContent";
import { AnalyticsEvents, trackEvent } from "./utils/analytics";

const VICTORY_SCREEN_DELAY_MS = 800;

interface LoomGameProps {
  matchData: ActiveMatchResponse;
  onAction: (actionName: string, data?: unknown) => Promise<void>;
  onPlayAgain: () => Promise<void>;
  gameSlug?: string | null;
  userId?: string | null;
  actionProgressMessage?: string | null;
  /** Error message to display in the action overlay */
  actionError?: string | null;
  onDismissError?: () => void;
  onRetryAction?: () => void;
  onAssetsLoaded?: () => void;
  gameTitle?: string | null;
  subtitle?: string | null;
  gameRules?: {
    overview: string;
    goal: string;
    gameplay: string[];
    end: string;
  } | null;
  showVictoryScreen?: boolean;
  userSettings?: UserSettings | undefined;
}

export function LoomGame({
  matchData,
  onAction,
  onPlayAgain,
  gameSlug,
  userId,
  actionProgressMessage,
  actionError,
  onDismissError,
  onRetryAction,
  onAssetsLoaded,
  gameTitle,
  gameRules,
  showVictoryScreen = true,
  userSettings,
}: LoomGameProps) {

  const [assetUrlMap, setAssetUrlMap] = React.useState<Record<string, string | null>>({});
  const [showRulesModal, setShowRulesModal] = React.useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = React.useState(false);
  const [victoryReady, setVictoryReady] = React.useState(false);
  const [victoryDismissed, setVictoryDismissed] = React.useState(false);

  // Fetch assets when gameVersionId is available
  React.useEffect(() => {
    if (!matchData.gameVersionId) {
      onAssetsLoaded?.();
      return;
    }

    const fetchAssets = async () => {
      try {
        const res = await fetch(
          `/api/assets?gameVersionId=${encodeURIComponent(matchData.gameVersionId!)}`,
        );
        if (!res.ok) {
          console.error(`Failed to fetch assets: ${res.status}`);
          onAssetsLoaded?.();
          return;
        }
        const data = (await res.json()) as { assets: Record<string, string | null> };
        setAssetUrlMap(data.assets);
        console.log("✅ [Asset Loading] Loaded assets from API:", Object.keys(data.assets));
      } catch (error) {
        console.error("Failed to fetch assets:", error);
      } finally {
        onAssetsLoaded?.();
      }
    };

    void fetchAssets();
  }, [matchData.gameVersionId, onAssetsLoaded]);

  // Build asset map (images only)
  const assetMap = React.useMemo(() => {
    const map = new Map<string, string>();
    const isSoundSlug = (slug: string) => !!slug.match(/\.(wav|mp3|ogg|m4a|mp4)$/i);

    for (const [slug, url] of Object.entries(assetUrlMap)) {
      if (url && !isSoundSlug(slug)) {
        map.set(slug, url);
      }
    }
    return map;
  }, [assetUrlMap]);
  const handleAction = React.useCallback(
    async (actionName: string, data?: unknown) => {
      try {
        await onAction(actionName, data);
      } catch (error) {
        console.error("Event execution error:", error);
      }
    },
    [onAction],
  );

  const gameState = matchData.gameState as SerializedGameState;
  const isGameComplete = matchData.isGameComplete ?? false;
  // Map PlayerResult types from API format to renderer format
  const gameResults = (matchData.gameResults ?? []).map((result) => ({
    ...result,
    outcome: result.outcome === "lose" ? ("loss" as const) : result.outcome,
  }));

  // Extract targetDate for daily games (from matchData if available, otherwise from gameState)
  const targetDate =
    matchData.targetDate ||
    (gameState as { gameParameters?: { targetDate?: string } } | null)?.gameParameters?.targetDate;

  // Track game completion
  const prevIsGameComplete = React.useRef(isGameComplete);
  React.useEffect(() => {
    if (isGameComplete && !prevIsGameComplete.current) {
      const playerResult = gameResults.find((r) => r.playerId === matchData.playerId);
      const won = playerResult?.outcome === "win";
      trackEvent(AnalyticsEvents.GAME_COMPLETED, userId, {
        gameSlug,
        matchId: matchData.matchId,
        won,
      });
    }
    prevIsGameComplete.current = isGameComplete;
  }, [isGameComplete, gameSlug, matchData.matchId, matchData.playerId, gameResults, userId]);

  // Listen for MENU_OPEN from Header component (no iframe, so message posts to same window)
  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "MENU_OPEN") {
        setShowMenuDrawer(true);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Delay victory screen to let game animations play
  React.useEffect(() => {
    if (isGameComplete) {
      setVictoryDismissed(false);
      const timer = setTimeout(() => setVictoryReady(true), VICTORY_SCREEN_DELAY_MS);
      return () => clearTimeout(timer);
    }
    setVictoryReady(false);
  }, [isGameComplete]);

  const isVictoryVisible = !!(
    showVictoryScreen &&
    isGameComplete &&
    gameResults.length > 0 &&
    victoryReady &&
    !victoryDismissed
  );

  if (!matchData.gameState) {
    return (
      <div className="relative w-full h-dvh overflow-hidden bg-slate-50">
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <div className="text-red-600 text-base mb-3 font-semibold">⚠️ Game State Error</div>
            <div className="text-gray-600 text-sm">Game state is not available.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-screen flex flex-col overflow-hidden"
      style={{
        backgroundColor: "var(--game-header)",
        "--game-shell-bottom-inset": "56px",
      } as React.CSSProperties}
    >
      {/* Disable FitColumn scaling on Reddit — its measure cycle breaks the h-full
          chain in scroll-based games, causing scale+clip that hides content. */}
      <style>{`[style*="transform-origin"] { transform: none !important; width: 100% !important; height: 100% !important; }`}</style>
      <div className="flex-1 min-h-0">
        <ReactGameHost
          matchData={matchData}
          gameSlug={gameSlug!}
          onAction={handleAction}
          assets={assetMap}
        />
      </div>
      {isVictoryVisible && (
        <div className="absolute inset-0 z-50">
          <VictoryScreen
            results={gameResults}
            playerId={matchData.playerId}
            onDismiss={() => setVictoryDismissed(true)}
            onRestart={onPlayAgain}
          >
            <WinScreenContent
              gameSlug={gameSlug!}
              currentUserId={userId || null}
              date={targetDate || undefined}
              userSettings={userSettings}
            />
          </VictoryScreen>
        </div>
      )}
      <GameMenuDrawer
        isOpen={showMenuDrawer}
        onClose={() => setShowMenuDrawer(false)}
        showResign={false}
        isGameComplete={isGameComplete}
        onViewResults={() => setVictoryDismissed(false)}
        {...(gameRules && { onRulesClick: () => setShowRulesModal(true) })}
        {...(gameTitle && { gameTitle })}
      />
      {gameRules && (
        <RulesModal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          gameTitle={gameTitle || "Game"}
          gameRules={gameRules}
        />
      )}
    </div>
  );
}
