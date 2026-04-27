import type {
  AvailableAction,
  GameColors,
  PlayerResult,
  PlayerTappedData,
  SerializedGameState,
} from "@fifth-door/loom";
import type { GameEvent } from "@fifth-door/loom-events";
import React from "react";
import { orpcClient } from "@/lib/api";
import { ELEMENT_INSPECTOR_SCRIPT, type InspectedElement } from "@/lib/element-inspector";
import { getApiUrl } from "@/lib/env";
import { isReactBundleToHostMessage } from "@/lib/react-game-protocol";
import { Sentry } from "@/lib/sentry";
import { useMatchStateStore } from "@/stores/matchStateStore";

function createIframeHtml(apiUrl: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="connect-src ${apiUrl}" />
    <style>
      html, body, #react-game-root {
        width: 100%;
        height: 100%;
        margin: 0;
        overflow: hidden;
        overscroll-behavior: contain;
      }

      body, #react-game-root, #react-game-root * {
        user-select: none;
        -webkit-user-select: none;
      }
    </style>
  </head>
  <body>
    <div id="react-game-root" style="position:fixed;inset:0"></div>
    <script>
      (function() {
        // Redirect Iconify CDN requests to our API proxy so icons work inside
        // the CSP-restricted iframe.
        var _origFetch = window.fetch;
        window.fetch = function(url, opts) {
          if (typeof url === "string" && url.indexOf("api.iconify.design") !== -1) {
            url = url.replace("https://api.iconify.design", "${apiUrl}/api/external/iconify");
          }
          return _origFetch.call(this, url, opts);
        };

        // Lock down navigation APIs before any game code runs.
        // The iframe sandbox (allow-scripts only) already blocks navigation at the
        // browser level, but this makes the APIs explicitly inert so game code gets
        // a clear no-op rather than a silent failure. Each override reports back to
        // the host so we can alert on attempts.
        function reportNav(api) {
          window.parent.postMessage({ type: "NAVIGATION_ATTEMPT", api: api }, "*");
        }
        Object.defineProperty(window, 'open', {
          value: function() { reportNav('window.open'); return null; },
          writable: false,
          configurable: false
        });
        try {
          Location.prototype.assign = function() { reportNav('location.assign'); };
          Location.prototype.replace = function() { reportNav('location.replace'); };
        } catch(e) {}

        window.onerror = function(message, source, lineno, colno, error) {
          window.parent.postMessage({
            type: "IFRAME_ERROR",
            message: String(message),
            stack: error && error.stack ? String(error.stack) : undefined,
            source: source ? source + ":" + lineno + ":" + colno : undefined
          }, "*");
        };
        window.onunhandledrejection = function(event) {
          var reason = event.reason;
          window.parent.postMessage({
            type: "IFRAME_ERROR",
            message: reason instanceof Error ? reason.message : (typeof reason === "string" ? reason : JSON.stringify(reason)),
            stack: reason instanceof Error && reason.stack ? String(reason.stack) : undefined
          }, "*");
        };

        var STYLE_TAG_ID = "loom-react-game-styles";
        function upsertStyles(cssText) {
          var styleEl = document.getElementById(STYLE_TAG_ID);
          if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = STYLE_TAG_ID;
            document.head.appendChild(styleEl);
          }
          styleEl.textContent = typeof cssText === "string" ? cssText : "";
        }

        var urlReplacements = {};
        var observerStarted = false;

        function patchImage(img) {
          var src = img.getAttribute("src");
          if (src && urlReplacements[src]) {
            img.src = urlReplacements[src];
          }
        }

        function patchAllImages() {
          var imgs = document.querySelectorAll("img");
          for (var i = 0; i < imgs.length; i++) patchImage(imgs[i]);
        }

        function startObserver() {
          if (observerStarted) return;
          observerStarted = true;
          var mo = new MutationObserver(function(mutations) {
            for (var i = 0; i < mutations.length; i++) {
              var m = mutations[i];
              if (m.type === "attributes" && m.target.tagName === "IMG") {
                patchImage(m.target);
              } else if (m.type === "childList") {
                for (var j = 0; j < m.addedNodes.length; j++) {
                  var node = m.addedNodes[j];
                  if (node.nodeType !== 1) continue;
                  if (node.tagName === "IMG") patchImage(node);
                  var nested = node.querySelectorAll ? node.querySelectorAll("img") : [];
                  for (var k = 0; k < nested.length; k++) patchImage(nested[k]);
                }
              }
            }
          });
          mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
        }

        window.addEventListener("message", function(event) {
          var msg = event.data || {};
          if (msg.type === "STYLES") {
            upsertStyles(msg.stylesCss);
            return;
          }
          if (msg.type === "ASSET_MAP_UPDATE") {
            var config = window.__LOOM_INIT_CONFIG__;
            if (!config || !config.assetMap) return;
            var assets = msg.assets;
            for (var slug in assets) {
              var oldUrl = config.assetMap[slug];
              if (oldUrl && oldUrl !== assets[slug]) {
                urlReplacements[oldUrl] = assets[slug];
              }
              config.assetMap[slug] = assets[slug];
            }
            patchAllImages();
            startObserver();
            return;
          }
          if (msg.type !== "INIT") return;

          var bundleCode = msg.bundleCode;
          var stylesCss = msg.stylesCss;
          var config = {};
          for (var key in msg) {
            if (key !== "bundleCode" && key !== "stylesCss") {
              config[key] = msg[key];
            }
          }

          window.__LOOM_INIT_CONFIG__ = config;
          upsertStyles(stylesCss);

          try {
            var mod = { exports: {} };
            new Function("module", "exports", bundleCode)(mod, mod.exports);
          } catch (err) {
            window.parent.postMessage({ type: "BUNDLE_ERROR", message: String(err) }, "*");
          }
        });

        window.parent.postMessage({ type: "READY" }, "*");
      })();
    </script>
    <script>${ELEMENT_INSPECTOR_SCRIPT}</script>
  </body>
</html>`;
}

interface ReactGameRendererProps {
  matchId: number;
  viewerId: number;
  /** Increment to force re-fetch of bundle/styles (e.g. on game_ready) */
  bundleRefreshTrigger?: number;
  /** Optional: when provided (e.g. from Studio), use these instead of match state store */
  gameState?: Record<string, unknown> | null;
  isGameComplete?: boolean;
  gameTitle?: string;
  assetMap?: Map<string, string>;
  results?: PlayerResult[] | null;
  /** Game events (toasts, animations, etc.) to forward to iframe */
  events?: GameEvent[];
  /** Available actions for the current player (overrides store when provided) */
  actions?: AvailableAction[];
  /** When true, STATE_UPDATE omits actionMeta from the match store (e.g. agent visual overlay). */
  omitStoreActionMeta?: boolean;
  onAction: (actionName: string, data?: unknown) => void;
  /** Called when the game bundle reports its color tokens on mount */
  onGameColors?: (colors: GameColors) => void;
  /** Called when the user taps the menu button in the game header */
  onMenuOpen?: () => void;
  /** Called when the user taps a player avatar */
  onPlayerTapped?: (player: PlayerTappedData) => void;
  /** When true, enables element inspector overlay in the iframe */
  inspectMode?: boolean;
  /** Called when user selects an element in inspect mode */
  onElementInspected?: (element: InspectedElement) => void;
  /** When true, enables tutorial mode in the game */
  tutorialMode?: boolean;
  /** When true, hides the header right slot (menu button) in the iframe */
  headerRightHidden?: boolean;
}

/**
 * Renders react-mode games in a sandboxed iframe.
 *
 * Fetches the compiled game bundle from the API and injects it into the iframe
 * via postMessage. Game state updates flow in via STATE_UPDATE messages; player
 * actions flow out via ACTION and INPUT messages.
 */
export function IframeReactGameRenderer({
  matchId,
  viewerId,
  bundleRefreshTrigger = 0,
  gameState: gameStateProp,
  isGameComplete: isGameCompleteProp,
  gameTitle,
  assetMap,
  results = null,
  events,
  actions: actionsProp,
  omitStoreActionMeta = false,
  onAction,
  onGameColors,
  onMenuOpen,
  onPlayerTapped,
  inspectMode = false,
  onElementInspected,
  tutorialMode = false,
  headerRightHidden = false,
}: ReactGameRendererProps) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const bundleCodeRef = React.useRef<string | null>(null);
  const stylesCssRef = React.useRef("");
  const initSentRef = React.useRef(false);
  const [bundleMounted, setBundleMounted] = React.useState(false);
  const [bundleError, setBundleError] = React.useState<string | null>(null);
  const iframeHtml = React.useMemo(() => createIframeHtml(getApiUrl()), []);

  const storeGameState = useMatchStateStore((s) => s.gameState);
  const storeIsGameComplete = useMatchStateStore((s) => s.isGameComplete);
  const storeActionMeta = useMatchStateStore((s) => s.actionMeta);
  const storeActions = useMatchStateStore((s) => s.actions);
  const gameState = gameStateProp ?? storeGameState;
  const isGameComplete = isGameCompleteProp ?? storeIsGameComplete;
  const actions = actionsProp ?? storeActions;
  const actionMetaForIframe = omitStoreActionMeta ? undefined : storeActionMeta;

  const assetMapRecord = React.useMemo(() => {
    if (!assetMap) return {};
    return Object.fromEntries(assetMap.entries());
  }, [assetMap]);

  const initConfigRef = React.useRef({ matchId, viewerId, gameTitle, assetMapRecord });
  initConfigRef.current = { matchId, viewerId, gameTitle, assetMapRecord };

  // Stable refs for message handler callbacks — avoids tearing down the
  // listener when callbacks change, which drops postMessages during the gap.
  const callbacksRef = React.useRef({
    onAction,
    onGameColors,
    onMenuOpen,
    onPlayerTapped,
    onElementInspected,
  });
  callbacksRef.current = {
    onAction,
    onGameColors,
    onMenuOpen,
    onPlayerTapped,
    onElementInspected,
  };

  const sendInit = React.useCallback(() => {
    const iframe = iframeRef.current;
    const bundleCode = bundleCodeRef.current;
    if (!iframe?.contentWindow || !bundleCode || initSentRef.current) return;

    const config = initConfigRef.current;
    initSentRef.current = true;
    iframe.contentWindow.postMessage(
      {
        type: "INIT",
        bundleCode,
        stylesCss: stylesCssRef.current,
        matchId: config.matchId,
        playerId: config.viewerId,
        gameTitle: config.gameTitle,
        // @deprecated Compat shim for bundles compiled before LoomTheme removal (FIF-971)
        theme: {
          surfaceColor: "#f1f5f9",
          playAreaColor: "#ffffff",
          gameTitle: config.gameTitle,
          headerColor: "#074030",
        },
        assetMap: config.assetMapRecord,
        apiUrl: getApiUrl(),
      },
      // srcdoc iframes with sandbox="allow-scripts" have a null origin. Browsers reject "null" as
      // a targetOrigin value, so we use "*". The connect-src CSP in the srcdoc restricts the game
      // to our own API only, which prevents fetch() exfiltration to third-party servers.
      "*",
    );
  }, []);

  // Fetch bundle and styles when gameVersionId or bundleRefreshTrigger changes (e.g. game_ready)
  React.useEffect(() => {
    if (!matchId) return;
    void bundleRefreshTrigger;

    initSentRef.current = false;
    setBundleMounted(false);
    bundleCodeRef.current = null;
    stylesCssRef.current = "";

    const bundleUrl = `${getApiUrl()}/api/loom/client-bundle/match/${matchId}`;
    const stylesUrl = `${getApiUrl()}/api/loom/client-styles/match/${matchId}`;
    Promise.all([
      fetch(bundleUrl, { credentials: "include" }).then((res) => {
        if (!res.ok)
          throw new Error(`Failed to load client bundle for match ${matchId}: ${res.status}`);
        return res.text();
      }),
      fetch(stylesUrl, { credentials: "include", cache: "no-store" })
        .then((res) => (res.ok ? res.text() : ""))
        .catch(() => ""),
    ])
      .then(([code, stylesCss]) => {
        bundleCodeRef.current = code;
        stylesCssRef.current = stylesCss;
        sendInit();
      })
      .catch((err) => {
        setBundleError(String(err));
      });
  }, [matchId, bundleRefreshTrigger, sendInit]);

  // Listen for messages from the iframe. Uses callbacksRef so the listener
  // is mounted once and never torn down due to callback identity changes.
  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (!isReactBundleToHostMessage(event.data)) return;

      const msg = event.data;
      const cbs = callbacksRef.current;
      switch (msg.type) {
        case "READY":
          initSentRef.current = false;
          setBundleMounted(false);
          sendInit();
          break;
        case "BUNDLE_MOUNTED":
          setBundleMounted(true);
          cbs.onGameColors?.(msg.gameColors);
          break;
        case "ACTION":
          cbs.onAction(msg.actionName, msg.data);
          break;
        case "MENU_OPEN":
          cbs.onMenuOpen?.();
          break;
        case "PLAYER_TAPPED":
          cbs.onPlayerTapped?.(msg.player);
          break;
        case "BUNDLE_ERROR":
          setBundleError(msg.message);
          Sentry.captureMessage(msg.message, {
            level: "error",
            tags: { source: "game_iframe", errorType: "bundle_error" },
            extra: { matchId },
          });
          break;
        case "IFRAME_ERROR":
          Sentry.captureEvent({
            message: msg.message,
            level: "error",
            tags: { source: "game_iframe", errorType: "runtime_error" },
            extra: { matchId, stack: msg.stack, source: msg.source },
          });
          break;
        case "NAVIGATION_ATTEMPT":
          void orpcClient.matches.reportNavigationAttempt({ matchId, api: msg.api });
          break;
        case "ELEMENT_INSPECTED":
          cbs.onElementInspected?.(msg.element);
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [sendInit, matchId]);

  // Forward asset map updates to iframe when assetMap changes after init
  const prevAssetMapRef = React.useRef(assetMapRecord);
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted) return;
    if (prevAssetMapRef.current === assetMapRecord) return;
    prevAssetMapRef.current = assetMapRecord;
    iframe.contentWindow.postMessage({ type: "ASSET_MAP_UPDATE", assets: assetMapRecord }, "*");
  }, [assetMapRecord, bundleMounted]);

  // Forward inspect mode toggle to iframe
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted) return;
    iframe.contentWindow.postMessage({ type: "INSPECT_MODE", enabled: inspectMode }, "*");
  }, [inspectMode, bundleMounted]);

  // Forward tutorial mode toggle to iframe
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted) return;
    iframe.contentWindow.postMessage({ type: "TUTORIAL_MODE", enabled: tutorialMode }, "*");
  }, [tutorialMode, bundleMounted]);

  // Forward header right hidden state to iframe
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted) return;
    iframe.contentWindow.postMessage(
      { type: "HEADER_RIGHT_HIDDEN", hidden: headerRightHidden },
      "*",
    );
  }, [headerRightHidden, bundleMounted]);

  // Forward events to iframe when they change
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted || !events || events.length === 0) return;
    iframe.contentWindow.postMessage({ type: "EVENTS", events }, "*");
  }, [bundleMounted, events]);

  // Forward state updates to the iframe whenever state changes or after the bundle mounts
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !bundleMounted || !gameState) return;

    const stylesCss = stylesCssRef.current;
    if (stylesCss) {
      iframe.contentWindow.postMessage({ type: "STYLES", stylesCss }, "*");
    }
    iframe.contentWindow.postMessage(
      {
        type: "STATE_UPDATE",
        gameState: gameState as SerializedGameState,
        isComplete: isGameComplete,
        results,
        viewerId,
        actionMeta: actionMetaForIframe,
        actions,
      },
      "*",
    );
  }, [bundleMounted, gameState, isGameComplete, results, viewerId, actionMetaForIframe, actions]);

  if (bundleError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-2 p-4 text-destructive">
        <p className="font-medium">Bundle error</p>
        <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-all">
          {bundleError}
        </pre>
      </div>
    );
  }

  return (
    <iframe
      key={bundleRefreshTrigger}
      ref={iframeRef}
      title="Game"
      sandbox="allow-scripts"
      srcDoc={iframeHtml}
      className="w-full h-full border-0"
    />
  );
}
