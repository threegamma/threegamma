import {
  type PlayerResult,
  type SerializedGameState,
  StartScreen,
  VictoryScreen,
} from "@fifth-door/loom-renderer";
import type { GameDescription } from "@fifth-door/schemas";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { domToPng } from "modern-screenshot";
import { useCallback, useEffect, useRef, useState } from "react";
import { LeaderboardPage } from "@/components/LeaderboardPage";
import {
  LobbyWaitingScreen,
  MatchErrorScreen,
  MatchLoadingScreen,
} from "@/components/loom-app/PreMatchScreens";
import { RulesModal } from "@/components/loom-app/RulesModal";
import {
  type IframeToParentMessage,
  isParentToIframeMessage,
  type ParentToIframeMessage,
  type PreMatchScreen,
} from "@/lib/preview-protocol";

export const Route = createFileRoute("/preview/game")({
  component: PreviewGamePage,
});

interface PreviewState {
  gameState: SerializedGameState | null;
  playerId: number;
  playerNames: Record<number, string>;
  isLoading: boolean;
  isGameComplete: boolean;
  gameResults?: PlayerResult[];
  assetMap: Map<string, string>;
  gameTitle?: string;
  gameDescription?: GameDescription | null;
  tutorialMode?: boolean;
  finalTimerSeconds?: number;
  leaderboard?: {
    gameId: number;
    gameTitle: string;
    leaderboardMode: string;
    date?: string;
  };
}

/**
 * Preview game route - renders inside an iframe for start screen preview.
 * Receives state from parent (IframePreview) via postMessage.
 */
function PreviewGamePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [preMatch, setPreMatch] = useState<PreMatchScreen | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [state, setState] = useState<PreviewState>({
    gameState: null,
    playerId: 1,
    playerNames: {},
    isLoading: false,
    isGameComplete: false,
    assetMap: new Map(),
  });

  const sendToParent = useCallback((message: IframeToParentMessage) => {
    window.parent.postMessage(message, window.location.origin);
  }, []);

  const handleRestart = useCallback(() => {
    sendToParent({ type: "RESTART_REQUESTED" });
  }, [sendToParent]);

  const handleLobbyOpen = useCallback(() => {
    sendToParent({ type: "LOBBY_REQUESTED" });
  }, [sendToParent]);

  const handleScreenshot = useCallback(async () => {
    if (!containerRef.current) {
      sendToParent({ type: "SCREENSHOT_RESULT", dataUrl: "" });
      return;
    }

    try {
      const dataUrl = await domToPng(containerRef.current, {
        scale: 1,
        font: { preferredFormat: "woff2" },
      });
      sendToParent({ type: "SCREENSHOT_RESULT", dataUrl });
    } catch {
      sendToParent({ type: "SCREENSHOT_RESULT", dataUrl: "" });
    }
  }, [sendToParent]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!isParentToIframeMessage(event.data)) return;

      const message = event.data as ParentToIframeMessage;

      switch (message.type) {
        case "SET_STATE":
          setPreMatch(null);
          setState({
            gameState: message.gameState,
            playerId: message.playerId,
            playerNames: message.playerNames,
            isLoading: message.isLoading,
            isGameComplete: message.isGameComplete,
            gameResults: message.gameResults,
            assetMap: new Map(Object.entries(message.assetMap)),
            gameTitle: message.gameTitle,
            gameDescription: message.gameDescription,
            tutorialMode: message.tutorialMode,
            finalTimerSeconds: message.finalTimerSeconds,
            leaderboard: message.leaderboard,
          });
          break;

        case "SET_PRE_MATCH":
          setPreMatch(message.preMatch);
          setState((prev) => ({
            ...prev,
            leaderboard: message.preMatch.leaderboard ?? prev.leaderboard,
          }));
          break;

        case "REQUEST_SCREENSHOT":
          handleScreenshot();
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleScreenshot]);

  useEffect(() => {
    sendToParent({ type: "READY" });
  }, [sendToParent]);

  // Listen for MENU_OPEN from game's Header component
  useEffect(() => {
    const handleMenuOpen = (event: MessageEvent) => {
      if (event.data?.type === "MENU_OPEN") {
        setShowRulesModal(true);
      }
    };
    window.addEventListener("message", handleMenuOpen);
    return () => window.removeEventListener("message", handleMenuOpen);
  }, []);

  const renderContent = () => {
    if (preMatch) {
      switch (preMatch.screen) {
        case "start":
          return (
            <StartScreen
              title={preMatch.gameTitle ?? ""}
              description={preMatch.description}
              quickRules={preMatch.quickRules}
              winCondition={preMatch.winCondition}
              dailyDate={preMatch.dailyDate}
              onStart={handleRestart}
              showLobbyButton={preMatch.showLobbyButton}
              onLobbyOpen={preMatch.showLobbyButton ? handleLobbyOpen : undefined}
              titleAnimationClass={preMatch.titleAnimationClass}
              buttonAnimationClass={preMatch.buttonAnimationClass}
            />
          );

        case "loading":
          return <MatchLoadingScreen />;

        case "error":
          return (
            <MatchErrorScreen
              errorMessage={preMatch.errorMessage}
              requestId={preMatch.requestId}
              onRetry={handleRestart}
            />
          );

        case "lobby":
          return (
            <LobbyWaitingScreen
              gameTitle={preMatch.gameTitle ?? ""}
              players={preMatch.lobbyPlayers ?? []}
              onOpenLobby={handleLobbyOpen}
            />
          );
      }
    }

    if (state.isGameComplete && state.gameResults) {
      return (
        <VictoryScreen
          results={state.gameResults.map((r) => ({
            playerId: r.playerId,
            outcome: r.outcome,
            score: r.score,
            placement: r.placement,
          }))}
          playerId={state.playerId}
          playerNames={state.playerNames}
          onRestart={handleRestart}
        >
          {state.leaderboard && (
            <LeaderboardPage
              gameId={state.leaderboard.gameId}
              gameTitle={state.leaderboard.gameTitle}
              leaderboardMode={state.leaderboard.leaderboardMode as "daily" | "all-time" | "weekly"}
              date={state.leaderboard.date}
              compact
            />
          )}
        </VictoryScreen>
      );
    }

    if (state.gameState) {
      return (
        <div className="h-full flex items-center justify-center bg-slate-100">
          {state.isLoading ? (
            <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
          ) : (
            <div className="text-center text-slate-500 text-sm px-4">
              <p>Game in progress</p>
              <p className="text-xs mt-1 text-slate-400">
                Full rendering requires running the game bundle
              </p>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="h-full flex items-center justify-center bg-slate-100">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  };

  return (
    <div ref={containerRef} className="h-screen w-screen overflow-hidden">
      {renderContent()}
      {(preMatch?.gameDescription ?? state.gameDescription) && (
        <RulesModal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          gameTitle={preMatch?.gameTitle ?? state.gameTitle ?? "Game"}
          gameDescription={preMatch?.gameDescription ?? state.gameDescription!}
        />
      )}
    </div>
  );
}
