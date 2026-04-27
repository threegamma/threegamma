import type { GameEvent } from "@fifth-door/loom-events";
import type { PlayerResult } from "@fifth-door/loom-renderer";
import React from "react";
import { orpcClient } from "@/lib/api";
import { logger } from "@/lib/logger";
import { useMatchStateStore } from "@/stores/matchStateStore";
import type { MatchPlayer } from "./useLobbyMatchStart";
import { useLoomAssets, useSoundAssets } from "./useLoomAssets";
import { playSoundsForViewer, processGameEvents } from "./useLoomEvents";
import { useMatchUpdates } from "./useMatchUpdates";
import { useSoundPlayer } from "./useSoundPlayer";

export type MatchPhase =
  | { type: "idle" }
  | { type: "starting" }
  | { type: "error"; error: unknown }
  | { type: "playing" };

export interface StartMatchResult {
  matchId: number;
  gameId?: number | null;
  gameVersionId?: number | null;
  players: MatchPlayer[];
  assetMap?: Record<string, string>;
}

interface MatchCompleteData {
  winnerIds?: number[];
  results?: Array<{
    playerId: number;
    outcome: PlayerResult["outcome"];
    score?: number;
    placement?: number;
  }>;
}

interface MatchResultRow {
  playerId: number;
  outcome: PlayerResult["outcome"];
  score?: number | null;
  placement?: number | null;
}

interface UseMatchLifecycleOptions {
  /** Function that creates a new match. Caller provides the specific API call.
   *  Return null to indicate a handled interruption (e.g., auth modal shown). */
  startMatchFn: () => Promise<StartMatchResult | null>;
  /** Called when the match completes (via SSE). */
  onMatchComplete?: (data?: MatchCompleteData) => void;
  /** Pre-loaded match to start in "playing" phase immediately. */
  existingMatch?: {
    matchId: number;
    userSlot: number;
    players: MatchPlayer[];
    gameId?: number | null;
    gameVersionId?: number;
  };
  /** When true, forces browser cache revalidation for asset fetches (studio mode). */
  forceRevalidateAssets?: boolean;
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errorRecord = error as Record<string, unknown>;
  return errorRecord.status === 404 || errorRecord.statusCode === 404;
}

function toPlayerResults(results: MatchResultRow[]): PlayerResult[] {
  return results.map((result) => ({
    playerId: result.playerId,
    outcome: result.outcome,
    score: result.score ?? undefined,
    placement: result.placement ?? undefined,
  }));
}

export interface MatchLifecycle {
  phase: MatchPhase;
  matchId: number | null;
  resolvedGameId: number | null;
  players: MatchPlayer[];
  viewingPlayer: number;
  isGameComplete: boolean;
  gameResults: PlayerResult[] | null;

  assetMap: Map<string, string>;
  playSound: (slug: string, volume?: number) => void;

  startMatch: () => Promise<void>;
  restart: () => void;
  switchPlayer: (slot: number) => void;
  onAction: (actionName: string, data?: unknown) => void;

  /**
   * Directly transition to "playing" with provided match data.
   * Used for lobby starts and other flows that bypass the normal start.
   */
  setActiveMatch: (data: {
    matchId: number;
    players: MatchPlayer[];
    viewingPlayer: number;
    gameId?: number | null;
    gameVersionId?: number | null;
    assetMap?: Record<string, string>;
  }) => void;

  /** Set the resolved gameId without resetting match state. */
  resolveGameId: (gameId: number) => void;
}

export function useMatchLifecycle({
  startMatchFn,
  onMatchComplete,
  existingMatch,
  forceRevalidateAssets,
}: UseMatchLifecycleOptions): MatchLifecycle {
  const matchesClientWithResults = orpcClient.matches as unknown as {
    getResults: (input: { matchId: number }) => Promise<MatchResultRow[]>;
  };
  const getResultsRef = React.useRef(matchesClientWithResults.getResults);
  getResultsRef.current = matchesClientWithResults.getResults;

  const initialPhase = existingMatch ? { type: "playing" as const } : { type: "idle" as const };
  const [phase, setPhase] = React.useState<MatchPhase>(initialPhase);
  const [matchId, setMatchId] = React.useState<number | null>(existingMatch?.matchId ?? null);
  const [resolvedGameId, setResolvedGameId] = React.useState<number | null>(
    existingMatch?.gameId ?? null,
  );
  const [players, setPlayers] = React.useState<MatchPlayer[]>(existingMatch?.players ?? []);
  const [viewingPlayer, setViewingPlayer] = React.useState(existingMatch?.userSlot ?? 1);
  const [isGameComplete, setIsGameComplete] = React.useState(false);
  const [gameResults, setGameResults] = React.useState<PlayerResult[] | null>(null);
  const [matchAssets, setMatchAssets] = React.useState<Record<string, string> | undefined>(
    undefined,
  );
  const [matchGameVersionId, setMatchGameVersionId] = React.useState<number | null>(
    existingMatch?.gameVersionId ?? null,
  );
  const completionResultsFetchAttemptedRef = React.useRef<number | null>(null);

  // Store actions
  const loadMatchState = useMatchStateStore((s) => s.load);
  const resetMatchState = useMatchStateStore((s) => s.reset);
  const storeIsGameComplete = useMatchStateStore((s) => s.isGameComplete);

  // Sync completion from store (handles loading a completed match)
  React.useEffect(() => {
    if (storeIsGameComplete && !isGameComplete) {
      setIsGameComplete(true);
    }
  }, [storeIsGameComplete, isGameComplete]);

  // Assets
  const { assetMap, isLoading: assetsLoading } = useLoomAssets(
    matchAssets,
    matchGameVersionId,
    forceRevalidateAssets,
  );
  const soundMap = useSoundAssets(matchAssets);
  const { playSound } = useSoundPlayer({ assetMap: soundMap });

  // Use ref for startMatchFn so it doesn't cause effect re-runs
  const startMatchFnRef = React.useRef(startMatchFn);
  startMatchFnRef.current = startMatchFn;

  // SSE subscription for match updates
  const handleMatchComplete = React.useCallback(
    (data: MatchCompleteData) => {
      setIsGameComplete(true);
      const playerResults: PlayerResult[] | null = data.results
        ? toPlayerResults(data.results)
        : null;
      setGameResults(playerResults);
      onMatchComplete?.(data);
    },
    [onMatchComplete],
  );

  const fetchMatchResults = React.useCallback(
    async (id: number, retriesLeft = 2): Promise<boolean> => {
      try {
        const fetchedResults = await getResultsRef.current({ matchId: id });
        if (fetchedResults.length > 0) {
          setGameResults(toPlayerResults(fetchedResults));
          return true;
        }
        return false;
      } catch (err) {
        if (isNotFoundError(err) && retriesLeft > 0) {
          window.setTimeout(() => {
            void fetchMatchResults(id, retriesLeft - 1);
          }, 250);
          return false;
        }
        throw err;
      }
    },
    [],
  );

  useMatchUpdates({
    matchId: matchId ?? 0,
    playerSlot: viewingPlayer,
    onPlaySound: playSound,
    onMatchComplete: handleMatchComplete,
  });

  // Clear store on mount and unmount
  React.useLayoutEffect(() => {
    resetMatchState();
    return () => resetMatchState();
  }, [resetMatchState]);

  // Load existing match state and assets on mount
  const existingMatchLoadedRef = React.useRef(false);
  React.useEffect(() => {
    if (existingMatch && !existingMatchLoadedRef.current) {
      existingMatchLoadedRef.current = true;
      loadMatchState(existingMatch.matchId, existingMatch.userSlot).catch((err) => {
        logger.error("Failed to load existing match state", { error: err });
      });

      // Fetch assets for existing match (needed for sounds on /play/:id)
      if (existingMatch.gameId) {
        orpcClient.loom
          .getGameAssets({ gameId: existingMatch.gameId })
          .then((result) => {
            setMatchAssets(result.assetMap);
            if (result.gameVersionId) setMatchGameVersionId(result.gameVersionId);
          })
          .catch((err) => {
            logger.error("Failed to fetch assets for existing match", { error: err });
          });
      }
    }
  }, [existingMatch, loadMatchState]);

  const startMatch = React.useCallback(async () => {
    resetMatchState();
    setPhase({ type: "starting" });
    setIsGameComplete(false);
    setGameResults(null);
    completionResultsFetchAttemptedRef.current = null;
    try {
      const result = await startMatchFnRef.current();
      // null means the start was interrupted gracefully (e.g., auth modal shown)
      if (!result) {
        setPhase({ type: "idle" });
        return;
      }
      setMatchId(result.matchId);
      setResolvedGameId(result.gameId ?? null);
      setMatchGameVersionId(result.gameVersionId ?? null);
      setPlayers(result.players);
      setMatchAssets(result.assetMap);
      setViewingPlayer(1);
      await loadMatchState(result.matchId, 1);
      const hasResults = await fetchMatchResults(result.matchId);
      if (hasResults) {
        setIsGameComplete(true);
      }
      setPhase({ type: "playing" });
    } catch (err) {
      logger.error("Failed to start match", { error: err });
      setPhase({ type: "error", error: err });
    }
  }, [fetchMatchResults, loadMatchState, resetMatchState]);

  React.useEffect(() => {
    if (!isGameComplete || !matchId || (gameResults && gameResults.length > 0)) {
      return;
    }
    if (completionResultsFetchAttemptedRef.current === matchId) {
      return;
    }

    completionResultsFetchAttemptedRef.current = matchId;
    fetchMatchResults(matchId).catch((err) => {
      logger.error("Failed to fetch match results after completion", {
        error: err,
        matchId,
      });
    });
  }, [fetchMatchResults, gameResults, isGameComplete, matchId]);

  const restart = React.useCallback(() => {
    setMatchId(null);
    resetMatchState();
    setIsGameComplete(false);
    setGameResults(null);
    setMatchAssets(undefined);
    setMatchGameVersionId(null);
    completionResultsFetchAttemptedRef.current = null;
    setPhase({ type: "idle" });
  }, [resetMatchState]);

  const switchPlayer = React.useCallback(
    async (slot: number) => {
      if (!matchId) return;
      setViewingPlayer(slot);
      await loadMatchState(matchId, slot);
    },
    [matchId, loadMatchState],
  );

  const onAction = React.useCallback(
    async (actionName: string, data?: unknown) => {
      if (!matchId) return;
      try {
        const response = await orpcClient.matches.executeAction({
          matchId,
          playerSlot: viewingPlayer,
          actionName,
          params: { data },
        });

        if (response && !response.success) {
          logger.error("Event returned failure", { message: response.message || "Event failed" });
          return;
        }

        if (response?.events && response.events.length > 0) {
          const events = response.events as GameEvent[];
          const { sounds } = processGameEvents(events);
          playSoundsForViewer(sounds, viewingPlayer, playSound);
        }

        await loadMatchState(matchId, viewingPlayer);
      } catch (err) {
        logger.error("Event failed", { error: err });
      }
    },
    [matchId, viewingPlayer, loadMatchState, playSound],
  );

  const setActiveMatch = React.useCallback(
    (data: {
      matchId: number;
      players: MatchPlayer[];
      viewingPlayer: number;
      gameId?: number | null;
      gameVersionId?: number | null;
      assetMap?: Record<string, string>;
    }) => {
      setMatchId(data.matchId);
      setPlayers(data.players);
      setViewingPlayer(data.viewingPlayer);
      if (data.gameId != null) setResolvedGameId(data.gameId);
      if (data.assetMap) setMatchAssets(data.assetMap);
      setMatchGameVersionId(data.gameVersionId ?? null);
      setIsGameComplete(false);
      setGameResults(null);
      completionResultsFetchAttemptedRef.current = null;
      setPhase({ type: "playing" });
    },
    [],
  );

  const resolveGameId = React.useCallback((id: number) => {
    setResolvedGameId(id);
  }, []);

  const effectivePhase: MatchPhase =
    phase.type === "playing" && assetsLoading ? { type: "starting" } : phase;

  return {
    phase: effectivePhase,
    matchId,
    resolvedGameId,
    players,
    viewingPlayer,
    isGameComplete,
    gameResults,
    assetMap,
    playSound,
    startMatch,
    restart,
    switchPlayer,
    onAction,
    setActiveMatch,
    resolveGameId,
  };
}
