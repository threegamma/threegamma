import { deserializeState, type HostToReactBundleMessage } from "@fifth-door/loom";
import type React from "react";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { LoomProvider } from "./LoomProvider";

import type { LoomContextValue } from "./types";

interface InitConfig {
  matchId: number;
  playerId: number;
  gameTitle?: string;
  assetMap: Record<string, string>;
  apiUrl?: string;
}

declare global {
  interface Window {
    __LOOM_INIT_CONFIG__?: InitConfig;
    __LOOM_GAME_COMPONENT__?: React.ComponentType;
  }
}

interface GameBridgeProps {
  Component: React.ComponentType;
  initialConfig: InitConfig;
}

function GameBridge({ Component, initialConfig }: GameBridgeProps) {
  const [contextValue, setContextValue] = useState<LoomContextValue>(() => ({
    state: {},
    viewerId: initialConfig.playerId,
    isComplete: false,
    events: [],
    actions: [],
    action: async (actionName, data) => {
      window.parent.postMessage({ type: "ACTION", actionName, data }, "*");
    },
    gameTitle: initialConfig.gameTitle,
    assets: new Map(Object.entries(initialConfig.assetMap)),
    results: null,
    tutorialMode: false,
    tutorialHints: [],
    platform: { type: "web" },
  }));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as HostToReactBundleMessage | undefined;
      if (!msg?.type) return;

      switch (msg.type) {
        case "STATE_UPDATE":
          setReady(true);
          setContextValue((prev) => ({
            ...prev,
            state: deserializeState(msg.gameState),
            isComplete: msg.isComplete,
            results: msg.results,
            actionMeta: msg.actionMeta,
            actions: msg.actions ?? [],
            ...(msg.viewerId != null ? { viewerId: msg.viewerId } : {}),
          }));
          break;
        case "EVENTS":
          setContextValue((prev) => ({
            ...prev,
            events: msg.events,
          }));
          break;
        case "ASSET_MAP_UPDATE":
          setContextValue((prev) => ({
            ...prev,
            assets: new Map([...prev.assets, ...Object.entries(msg.assets)]),
          }));
          break;
        case "TUTORIAL_MODE":
          setContextValue((prev) => ({
            ...prev,
            tutorialMode: msg.enabled,
            tutorialHints: msg.hints ?? [],
          }));
          break;
        case "HEADER_RIGHT_HIDDEN":
          setContextValue((prev) => ({
            ...prev,
            headerRightHidden: msg.hidden,
          }));
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const primary = style.getPropertyValue("--game-primary").trim() || "#074030";
    const header = style.getPropertyValue("--game-header").trim() || primary;
    const button = style.getPropertyValue("--game-button").trim() || header;
    const textOnPrimary = style.getPropertyValue("--game-text-on-primary").trim() || "white";
    window.parent.postMessage(
      { type: "BUNDLE_MOUNTED", gameColors: { primary, header, button, textOnPrimary } },
      "*",
    );
  }, []);

  if (!ready) return null;

  return (
    <LoomProvider value={contextValue}>
      <Component />
    </LoomProvider>
  );
}

/**
 * Entry point for React game bundles.
 *
 * Supports two mounting contexts:
 * - **Iframe** (web app): Config is pre-set on window.__LOOM_INIT_CONFIG__ by
 *   the iframe shell. Communication uses postMessage with the parent frame.
 * - **Script tag** (Reddit/Devvit): Config is pre-set on window.__LOOM_INIT_CONFIG__
 *   by the host page. Communication uses postMessage on the same window
 *   (window.parent === window). The same protocol works because messages are
 *   filtered by type.
 *
 * If no config is found, the component is registered globally for the host to
 * mount later.
 */
export function iframeMount(Component: React.ComponentType): void {
  // Always register globally so hosts can discover the component
  window.__LOOM_GAME_COMPONENT__ = Component;

  // Set body background to header color so the area behind the GameShell
  // (status bar, overscroll, rounded corners) matches the header bar.
  document.body.style.backgroundColor = "var(--game-header, var(--game-primary))";

  const config = window.__LOOM_INIT_CONFIG__;
  if (!config) {
    return;
  }

  const container = document.getElementById("react-game-root");
  if (!container) {
    window.parent.postMessage(
      { type: "BUNDLE_ERROR", message: "No #react-game-root element found in iframe" },
      "*",
    );
    return;
  }

  try {
    const root = createRoot(container);
    root.render(<GameBridge Component={Component} initialConfig={config} />);
  } catch (err) {
    window.parent.postMessage({ type: "BUNDLE_ERROR", message: String(err) }, "*");
  }
}
