import {
  type SerializedGameState,
  type PlayerResult,
  deserializeState,
} from "@fifth-door/loom";
import { LoomProvider, type LoomContextValue, type PlatformContext } from "@fifth-door/loom-client";
import React from "react";
import type { ActiveMatchResponse } from "../shared/types/api";
import { RedditSaysClient } from "@fifth-door/loom/games/reddit-says/client";
import KnowledgeKeepersClient from "@fifth-door/loom/games/knowledge-keepers/client";
import BuildingTheNexusClient from "@fifth-door/loom/games/building-the-nexus/client";
import PunchOutClient from "@fifth-door/loom/games/punch-out/client";
import Make67Client from "@fifth-door/loom/games/make-67/client";
import StonkMarketClient from "@fifth-door/loom/games/stonk-market/client";
import BelowDeckFeudClient  from "@fifth-door/loom/games/below-deck-feud/client";
import TenTrackTrialsClient from "@fifth-door/loom/games/10-track-trials/client";
import BiggestAHClient from "@fifth-door/loom/games/biggest-ah/client";

import redditSaysStyles from "../../../loom/src/games/reddit-says/client/styles.css?inline";
import knowledgeKeepersStyles from "../../../loom/src/games/knowledge-keepers/client/styles.css?inline";
import buildingTheNexusStyles from "../../../loom/src/games/building-the-nexus/client/styles.css?inline";
import punchOutStyles from "../../../loom/src/games/punch-out/client/styles.css?inline";
import make67Styles from "../../../loom/src/games/make-67/client/styles.css?inline";
import stonkMarketStyles from "../../../loom/src/games/stonk-market/client/styles.css?inline";
import BelowDeckFeudStyles from "../../../loom/src/games/below-deck-feud/client/styles.css?inline";
import tenTrackTrialsStyles from "../../../loom/src/games/10-track-trials/client/styles.css?inline";
import biggestAHStyles from "../../../loom/src/games/biggest-ah/client/styles.css?inline";

/**
 * Registry of statically-bundled React game components.
 *
 * Devvit's CSP blocks dynamic code execution, so game client bundles must be
 * included in the Reddit app's build. When Devvit supports dynamic script
 * loading (via CDN allowlist or relaxed CSP), this can be replaced with
 * runtime bundle fetching.
 */
const GAME_COMPONENTS: Record<string, React.ComponentType> = {
  // Reddit Says
  "loom-reddit-says": RedditSaysClient,
  "reddit-says": RedditSaysClient,
  // Knowledge Keepers
  "loom-knowledge-keepers": KnowledgeKeepersClient,
  "sleeping-thistle-rotunda": KnowledgeKeepersClient,
  // Building the Nexus
  "loom-building-the-nexus": BuildingTheNexusClient,
  "timeless-driftwood-hollow": BuildingTheNexusClient,
  // Punch Out
  "loom-punch-out": PunchOutClient,
  "restless-slate-tower": PunchOutClient,
  // Make 67
  "loom-make-67": Make67Client,
  "frozen-crystal-bower": Make67Client,
  // Stonk Market
  "loom-stonk-market": StonkMarketClient,
  "hollow-glass-hall": StonkMarketClient,
  // Below Deck Feud
  "echoing-oak-conservatory": BelowDeckFeudClient,
  // 10-Track Trials
  "tarnished-glass-balcony": TenTrackTrialsClient,
  // Biggest AH
  "loom-biggest-ah": BiggestAHClient,
  "biggest-ah": BiggestAHClient,
};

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
  "echoing-oak-conservatory": BelowDeckFeudStyles,
  "tarnished-glass-balcony": tenTrackTrialsStyles,
  "loom-biggest-ah": biggestAHStyles,
  "biggest-ah": biggestAHStyles,
};

interface ReactGameHostProps {
  matchData: ActiveMatchResponse;
  gameSlug: string;
  onAction: (actionName: string, data?: unknown) => Promise<void>;
  assets?: Map<string, string>;
}

const EMPTY_ASSETS = new Map<string, string>();

export function ReactGameHost({ matchData, gameSlug, onAction, assets = EMPTY_ASSETS }: ReactGameHostProps) {
  const GameComponent = GAME_COMPONENTS[gameSlug];
  const gameStyles = GAME_STYLES[gameSlug];

  // Queue-based action serialization: suppress matchData updates while actions are
  // in-flight so optimistic state isn't reverted by intermediate server responses.
  const queueRef = React.useRef<Array<{ name: string; data?: unknown }>>([]);
  const executingRef = React.useRef(false);
  const pendingMatchDataRef = React.useRef(matchData);
  const [effectiveMatchData, setEffectiveMatchData] = React.useState(matchData);

  React.useEffect(() => {
    pendingMatchDataRef.current = matchData;
    if (!executingRef.current) {
      setEffectiveMatchData(matchData);
    }
  }, [matchData]);

  const processQueue = React.useCallback(async () => {
    while (queueRef.current.length > 0) {
      const next = queueRef.current.shift()!;
      try {
        await onAction(next.name, next.data);
      } catch (err) {
        console.error("Queued action error:", err);
      }
    }
    executingRef.current = false;
    setEffectiveMatchData(pendingMatchDataRef.current);
  }, [onAction]);

  const handleAction = React.useCallback(
    async (actionName: string, data?: unknown) => {
      if (executingRef.current) {
        queueRef.current.push({ name: actionName, data });
        return;
      }
      executingRef.current = true;
      try {
        await onAction(actionName, data);
        await processQueue();
      } catch (err) {
        console.error("Action error:", err);
        executingRef.current = false;
        setEffectiveMatchData(pendingMatchDataRef.current);
      }
    },
    [onAction, processQueue],
  );

  const gameState = effectiveMatchData.gameState as SerializedGameState | null;
  // Accumulate state across updates: shallow-merge new state over previous so fields
  // present in an earlier update survive if a later update omits them. This guards
  // against server/client version skew where the compiled game bundle in the DB may
  // not return fields the statically-bundled client code expects.
  const prevStateRef = React.useRef<Record<string, unknown> | null>(null);
  const state = React.useMemo(() => {
    if (!gameState) return prevStateRef.current;
    const deserialized = deserializeState(gameState);
    const merged = prevStateRef.current
      ? { ...prevStateRef.current, ...deserialized }
      : deserialized;
    prevStateRef.current = merged;
    return merged;
  }, [gameState]);

  const platform = React.useMemo<PlatformContext>(
    () => ({
      type: "reddit",
      createPost: async (params) => {
        const res = await fetch("/api/content-post", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        });
        if (!res.ok) {
          const err = await res.text();
          throw new Error(err || `Failed to create post: HTTP ${res.status}`);
        }
        return res.json();
      },
      postComment: async (params) => {
        const res = await fetch("/api/content-comment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        });
        if (!res.ok) {
          const err = await res.text();
          throw new Error(err || `Failed to post comment: HTTP ${res.status}`);
        }
      },
    }),
    [],
  );

  const contextValue = React.useMemo<LoomContextValue | null>(
    () =>
      state
        ? {
            state,
            viewerId: effectiveMatchData.playerId,
            isComplete: effectiveMatchData.isGameComplete ?? false,
            events: [],
            action: handleAction,
            actions: [],
            assets,
            results: (effectiveMatchData.gameResults ?? null) as PlayerResult[] | null,
            platform,
          }
        : null,
    [state, effectiveMatchData, handleAction, assets, platform],
  );

  if (!GameComponent) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-red-600 text-sm">
          No React renderer available for game: {gameSlug}
        </div>
      </div>
    );
  }

  if (!contextValue) {
    return null;
  }

  return (
    <div className="h-full">
      {gameStyles && <style>{gameStyles}</style>}
      <LoomProvider value={contextValue}>
        <GameComponent />
      </LoomProvider>
    </div>
  );
}
