import { navigateTo } from "@devvit/web/client";
import type { GameEvent } from "@fifth-door/loom-events";
import { eventTargetsViewer } from "@fifth-door/loom-client";
import React, { useEffect, useState } from "react";
import { DISCORD_URL } from "./constants/links";
import type { MatchEvent } from "@fifth-door/loom-events";
import type { ActiveMatchResponse, InitResponse, PlayerResult } from "../shared/types/api";
import { LoadingState } from "./components/LoadingState";
import { LoomGame } from "./LoomGame";
import { useActionProgress } from "./hooks/useActionProgress";
import { useRealtimeMatchUpdates } from "./hooks/useRealtimeMatchUpdates";
import { useSounds } from "./hooks/useSounds";

export const App = () => {
  const [initResult, setInitResult] = useState<InitResponse | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const [matchData, setMatchData] = useState<ActiveMatchResponse | null>(null);
  const [isLoadingMatch, setIsLoadingMatch] = useState(false);
  const [areAssetsLoaded, setAreAssetsLoaded] = useState(false);
  const [matchStartError, setMatchStartError] = useState<string | null>(null);
  const [hasCheckedActiveMatch, setHasCheckedActiveMatch] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const lastEventRef = React.useRef<{ actionName: string; data?: unknown } | null>(null);

  // Pre-load sounds for realtime events
  const { playSound } = useSounds();

  // Poll for action progress during long-running operations (LLM calls)
  const {
    progressMessage: polledProgressMessage,
    startPolling,
    stopPolling,
  } = useActionProgress({
    matchId: matchData?.matchId,
    pollIntervalMs: 2000, // Poll every 2 seconds
    maxPollDurationMs: 120_000, // Give up after 120 seconds (above server timeout)
  });

  // Call /api/init on mount
  useEffect(() => {
    const init = async () => {
      setIsInitializing(true);
      setRequiresRefresh(false);
      try {
        let data: InitResponse | null = null;

        for (let attempt = 1; attempt <= 2; attempt += 1) {
          const res = await fetch("/api/init");
          if (!res.ok) {
            const errorData = await res.json() as { requiresRefresh?: boolean };
            setRequiresRefresh(errorData.requiresRefresh || false);
            if (attempt < 2 && !errorData.requiresRefresh) {
              await new Promise((resolve) => setTimeout(resolve, 400));
              continue;
            }
            return;
          }
          data = await res.json() as InitResponse;
          break;
        }

        setInitResult(data);
      } catch (err) {
        console.error("Failed to init:", err);
        setInitResult(null);
      } finally {
        setIsInitializing(false);
      }
    };
    void init();
  }, []);

  const startNewMatch = React.useCallback(async () => {
    if (!initResult?.userId || !initResult?.gameSlug) {
      return;
    }

    setIsLoadingMatch(true);
    setMatchStartError(null);
    try {
      const res = await fetch("/api/match/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: initResult.userId,
          gameSlug: initResult.gameSlug,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = `Failed to start match: HTTP ${res.status}`;
        try {
          const errorJson = JSON.parse(errorText) as { message?: string; error?: string };
          errorMessage = errorJson.message || errorJson.error || errorMessage;
        } catch {
          // If error text is not JSON, use it as-is if it's not empty
          if (errorText) {
            errorMessage = errorText;
          }
        }
        throw new Error(errorMessage);
      }

      const data: ActiveMatchResponse = await res.json();
      setMatchData(data);
      setMatchStartError(null);
      console.log("New match started:", data);
    } catch (err) {
      console.error("Failed to start new match:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to start new match";
      setMatchStartError(errorMessage);
      // Don't clear matchData on error - keep the previous match so user can still see their game
    } finally {
      setIsLoadingMatch(false);
    }
  }, [initResult]);

  // Helper function to execute bot turns until it's a human's turn
  const executeBotTurns = React.useCallback(async (
    currentMatchId: number,
    nextPlayerId: number,
    currentMatchData: ActiveMatchResponse,
  ): Promise<ActiveMatchResponse> => {
    let updatedMatchData = currentMatchData;
    let botPlayerId: number | null = nextPlayerId;

    while (botPlayerId !== null) {
      console.log(`🤖 Executing bot turn for player ${botPlayerId}`);
      
      try {
        const botRes = await fetch("/api/game/bot-play", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            matchId: currentMatchId,
            playerId: botPlayerId,
          }),
        });

        if (!botRes.ok) {
          console.error(`Bot play failed: HTTP ${botRes.status}`);
          break;
        }

        const botResult = (await botRes.json()) as {
          success: boolean;
          gameState?: unknown;
          actions?: unknown[];
          layout?: unknown;
          botAction?: string;
          nextPlayerIsBot?: boolean;
          nextPlayerId?: number | null;
        };

        if (!botResult.success) {
          console.error("Bot action failed");
          break;
        }

        console.log(`✅ Bot ${botPlayerId} executed: ${botResult.botAction}`);

        // Update match data with bot's result
        updatedMatchData = {
          ...updatedMatchData,
          gameState: botResult.gameState ?? updatedMatchData.gameState,
          actions: botResult.actions ?? updatedMatchData.actions,
          layout: botResult.layout ?? updatedMatchData.layout,
        };

        // Check if another bot needs to play
        if (botResult.nextPlayerIsBot && botResult.nextPlayerId) {
          botPlayerId = botResult.nextPlayerId;
        } else {
          botPlayerId = null;
        }
      } catch (error) {
        console.error("Error executing bot turn:", error);
        break;
      }
    }

    return updatedMatchData;
  }, []);

  // Call /api/match/active after init completes if userId is available
  useEffect(() => {
    // Guard to prevent duplicate calls (React StrictMode runs effects twice in dev)
    let isMounted = true;

    const fetchActiveMatch = async () => {
      if (!initResult?.userId || hasCheckedActiveMatch) {
        return;
      }

      if (!initResult.gameSlug) {
        console.error("Cannot fetch active match: gameSlug not available from init");
        if (isMounted) {
          setIsLoadingMatch(false);
          setHasCheckedActiveMatch(true);
        }
        return;
      }

      setIsLoadingMatch(true);
      try {
        const res = await fetch(
          `/api/match/active?userId=${encodeURIComponent(initResult.userId)}&gameSlug=${encodeURIComponent(initResult.gameSlug)}`,
        );
        if (!res.ok) {
          const errorText = await res.text();
          let errorMessage = `Failed to get or create match: HTTP ${res.status}`;
          try {
            const errorJson = JSON.parse(errorText) as { message?: string; error?: string };
            errorMessage = errorJson.message || errorJson.error || errorMessage;
          } catch {
            if (errorText) {
              errorMessage = errorText;
            }
          }
          throw new Error(errorMessage);
        }
        const data = (await res.json()) as ActiveMatchResponse & {
          nextPlayerIsBot?: boolean;
          nextPlayerId?: number | null;
        };
        
        let finalData: ActiveMatchResponse = data;
        
        // If next player is a bot (match started with bot's turn), execute bot turns
        if (data.nextPlayerIsBot && data.nextPlayerId) {
          console.log(`🤖 Match started with bot's turn, executing initial bot turns`);
          finalData = await executeBotTurns(data.matchId, data.nextPlayerId, data);
        }
        
        if (isMounted) {
          setMatchData(finalData);
          setHasCheckedActiveMatch(true);
          setAreAssetsLoaded(false); // Reset asset loading state when new match loads
          console.log("Match data (active or newly created):", finalData);
        }
      } catch (err) {
        console.error("Failed to fetch or create match:", err);
        const errorMessage = err instanceof Error ? err.message : "Failed to get or create match";
        if (isMounted) {
          setMatchStartError(errorMessage);
          setHasCheckedActiveMatch(true);
        }
      } finally {
        if (isMounted) {
          setIsLoadingMatch(false);
        }
      }
    };

    if (initResult && !isInitializing) {
      void fetchActiveMatch();
    }

    return () => {
      isMounted = false;
    };
  }, [initResult, isInitializing, hasCheckedActiveMatch, executeBotTurns]);

  // Auto-dismiss match start error after 5 seconds
  useEffect(() => {
    if (matchStartError) {
      const timer = setTimeout(() => {
        setMatchStartError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [matchStartError]);

  const handleAction = async (actionName: string, data?: unknown) => {
    if (!matchData) {
      console.error("Cannot execute event: no match data");
      return;
    }

    lastEventRef.current = { actionName, data };
    setActionError(null);

    startPolling();

    try {
      const res = await fetch("/api/game/execute-action", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          actionName,
          params: { data },
          matchId: matchData.matchId,
          playerId: matchData.playerId,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to execute event`);
      }

      const result = (await res.json()) as {
        success: boolean;
        message?: string;
        gameState?: {
          events?: GameEvent[];
          [key: string]: unknown;
        };
        actions?: unknown[];
        layout?: unknown;
        matchId?: number;
        playerId?: number;
        nextPlayerIsBot?: boolean;
        nextPlayerId?: number | null;
        inputs?: unknown[];
        isGameComplete?: boolean;
        gameResults?: Array<{ playerId: number; outcome: string; score?: number }>;
        playerNames?: Record<number, string>;
      };

      if (!result.success) {
        const errorMessage = result.message || "Event failed. Please try again.";
        console.error("Event failed:", errorMessage);
        setActionError(errorMessage);
        stopPolling();
        return;
      }

      // Extract and play sounds from response events
      const events = result.gameState?.events || [];
      for (const event of events) {
        if (event.type === "sound_effect") {
          if (eventTargetsViewer(event, matchData.playerId)) {
            playSound(event.data.sound, event.data.volume);
          }
        }
      }

      let updatedMatchData: ActiveMatchResponse = {
        ...matchData,
        gameState: result.gameState ?? matchData.gameState,
        actions: result.actions ?? matchData.actions,
        layout: result.layout ?? matchData.layout,
        matchId: result.matchId ?? matchData.matchId,
        playerId: result.playerId ?? matchData.playerId,
        inputs: (result.inputs as ActiveMatchResponse["inputs"]) ?? matchData.inputs,
        isGameComplete: result.isGameComplete ?? matchData.isGameComplete,
        gameResults: (result.gameResults as ActiveMatchResponse["gameResults"]) ?? matchData.gameResults,
        playerNames: result.playerNames ?? matchData.playerNames,
        theme: (result.theme as ActiveMatchResponse["theme"]) ?? matchData.theme,
      };

      if (result.nextPlayerIsBot && result.nextPlayerId) {
        updatedMatchData = await executeBotTurns(
          updatedMatchData.matchId,
          result.nextPlayerId,
          updatedMatchData,
        );
      }

      setMatchData(updatedMatchData);
      stopPolling();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to execute event. Please try again.";
      console.error("Failed to execute event:", error);
      setActionError(errorMessage);
      stopPolling();
    }
  };

  // Handle realtime match events
  const handleMatchEvent = React.useCallback(
    async (event: MatchEvent) => {
      console.log("[App] 📨 Received match event:", event.type, event.data);
      
      if (!matchData || !initResult?.userId || !initResult?.gameSlug) {
        console.log("[App] ⚠️ Skipping event - missing matchData or initResult");
        return;
      }

      // Skip refetching if game is already complete
      const gameState = matchData.gameState as { gameOver?: boolean; gameStatus?: string } | null;
      const isGameComplete = gameState?.gameOver === true || gameState?.gameStatus === "completed";

      // Handle different event types
      switch (event.type) {
        case "player_action_executed":
        case "player_turn_start": {
          // Don't refetch if game is already complete
          if (isGameComplete) {
            console.log("[App] ⏭️ Skipping refetch - game is already complete");
            break;
          }
          // Refetch match state when actions are executed or turns change
          try {
            const res = await fetch(
              `/api/match/active?userId=${encodeURIComponent(initResult.userId)}&gameSlug=${encodeURIComponent(initResult.gameSlug)}`,
            );
            if (res.ok) {
              const updatedData: ActiveMatchResponse = await res.json();
              setMatchData(updatedData);
            }
          } catch (error) {
            console.error("Failed to refetch match state after event:", error);
          }
          break;
        }

        case "match_log": {
          // Match log events - could show notifications or update UI
          console.log("Match log:", event.data);
          break;
        }

        case "sound_effect": {
          console.log("[App] 🔊 Received sound_effect event:", event.data);
          const { sound, volume } = event.data;
          if (eventTargetsViewer(event, matchData.playerId)) {
            console.log(`[App] ✅ Playing sound: "${sound}"`);
            playSound(sound, volume);
          } else {
            console.log(`[App] ⏭️ Skipping sound - not for this player`);
          }
          break;
        }

        case "match_complete": {
          // Match completed - update local state to mark as complete
          // Don't refetch from /active as that could create a new match
          console.log("[App] 🏁 Match complete event received");
          const completeData = event.data as { gameState?: unknown; gameResults?: unknown[] };
          if (completeData.gameState) {
            setMatchData({
              ...matchData,
              gameState: completeData.gameState,
              isGameComplete: true,
              ...(completeData.gameResults && {
                gameResults: completeData.gameResults as PlayerResult[],
              }),
            });
          }
          break;
        }

        case "action_progress": {
          // Action progress is now handled via polling (useActionProgress hook)
          // This event is still logged for debugging but not used for UI updates
          const progressData = event.data as { stage: string; message: string };
          console.log("[App] ⏳ Action progress (via realtime):", progressData.message);
          break;
        }

        default:
          // Other events - log for debugging
          console.log("Unhandled match event:", event.type, event.data);
      }
    },
    [matchData, initResult, playSound],
  );

  // Subscribe to realtime match updates
  useRealtimeMatchUpdates({
    matchId: matchData?.matchId,
    playerId: matchData?.playerId,
    onEvent: handleMatchEvent,
  });

  // Show error state if init failed
  if (requiresRefresh) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border border-gray-100">
          <div className="text-7xl mb-6 animate-pulse">🔄</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3 leading-tight">
            Refresh the page to track your stats!
          </h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            We'd do it for you, but Reddit's house rules won't let us.
          </p>
        </div>
      </div>
    );
  }

  // Show loading state when initializing or loading match
  if (isInitializing || isLoadingMatch) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingState message={"Loading..."} />
      </div>
    );
  }

  // Show game when matchData is available
  if (matchData) {
    return (
      <>
        {matchStartError && (
          <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-4 py-2 rounded z-50 shadow-lg max-w-md">
            <div className="font-semibold">Failed to start new match</div>
            <div className="text-sm">{matchStartError}</div>
          </div>
        )}
        {!areAssetsLoaded && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50">
            <LoadingState message={"Loading..."} />
          </div>
        )}
        <LoomGame
          matchData={matchData}
          onAction={handleAction}
          onPlayAgain={startNewMatch}
          gameSlug={initResult?.gameSlug || null}
          userId={initResult?.userId || null}
          actionProgressMessage={polledProgressMessage}
          actionError={actionError}
          onDismissError={() => setActionError(null)}
          onRetryAction={() => {
            const last = lastEventRef.current;
            if (!last) return;
            setActionError(null);
            void handleAction(last.actionName, last.data);
          }}
          onAssetsLoaded={() => setAreAssetsLoaded(true)}
          gameTitle={initResult?.gameTitle || null}
          subtitle={initResult?.subtitle || null}
          gameRules={initResult?.gameRules || null}
          showVictoryScreen={initResult?.showVictoryScreen ?? true}
          userSettings={initResult?.userSettings}
        />
      </>
    );
  }

  // Show error state if match check failed
  if (hasCheckedActiveMatch && !matchData && !isLoadingMatch) {
    return (
      <div className="flex relative flex-col justify-center items-center min-h-screen gap-4">
        <div className="flex flex-col gap-2 items-center">
          {!initResult?.gameSlug && (
            <div className="mt-2 p-4 bg-red-100 rounded max-w-md text-sm">
              <div className="font-semibold mb-1">Failed to load game.</div>
              <div>Failed to load game. Please refresh the page.</div>
            </div>
          )}
          {matchStartError && (
            <div className="mt-2 p-4 bg-red-100 rounded max-w-md text-sm">
              <div className="font-semibold mb-1">Error:</div>
              <div>{matchStartError}</div>
            </div>
          )}
        </div>
        <footer className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3 text-[0.8em] text-gray-600">
          <button
            type="button"
            className="cursor-pointer"
            onClick={() => navigateTo(DISCORD_URL)}
          >
            Discord
          </button>
        </footer>
      </div>
    );
  }

  // This should not be reached since matchData should always be set after check
  return null;
};
