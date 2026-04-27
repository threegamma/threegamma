import { logger } from "@fifth-door/logger";
import type { GameObservation } from "@fifth-door/loom/runtime/DenoTestGameRunner";
import type { Browser, BrowserContext, Page } from "playwright";
import { chromium } from "playwright";

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const RENDER_SETTLE_MS = 500;

/**
 * Minimal HTML shell that mirrors the production iframe rendering pipeline.
 * Listens for INIT (loads bundle via new Function) and STATE_UPDATE (pushes
 * state into the mounted React game). No iframe sandboxing — Playwright
 * loads this directly as the page content.
 */
function createEvalPageHtml(stylesCss: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      html, body, #react-game-root {
        width: 100%;
        height: 100%;
        margin: 0;
      }
      body, #react-game-root, #react-game-root * {
        user-select: none;
        -webkit-user-select: none;
      }
    </style>
    <style id="loom-react-game-styles">${stylesCss}</style>
  </head>
  <body>
    <div id="react-game-root" style="position:fixed;inset:0"></div>
    <script>
      (function() {
        window.__EVAL_READY__ = false;
        window.__EVAL_MOUNTED__ = false;

        window.addEventListener("message", function(event) {
          var msg = event.data || {};

          if (msg.type === "INIT") {
            window.__LOOM_INIT_CONFIG__ = {
              matchId: msg.matchId || 0,
              playerId: msg.playerId || 1,
              gameTitle: msg.gameTitle || "Eval Game",
              assetMap: msg.assetMap || {},
              apiUrl: msg.apiUrl || "",
            };

            if (msg.stylesCss) {
              var styleEl = document.getElementById("loom-react-game-styles");
              if (styleEl) styleEl.textContent = msg.stylesCss;
            }

            try {
              var mod = { exports: {} };
              new Function("module", "exports", msg.bundleCode)(mod, mod.exports);
            } catch (err) {
              window.__EVAL_ERROR__ = String(err);
            }
            return;
          }

          if (msg.type === "STATE_UPDATE") {
            window.__EVAL_READY__ = true;
            return;
          }
        });

        window.__EVAL_PENDING_ACTION__ = null;

        var origPostMessage = window.postMessage.bind(window);
        window.postMessage = function(msg) {
          if (msg && msg.type === "BUNDLE_MOUNTED") {
            window.__EVAL_MOUNTED__ = true;
          }
          if (msg && msg.type === "ACTION") {
            window.__EVAL_PENDING_ACTION__ = {
              actionName: msg.actionName,
              data: msg.data,
            };
          }
          return origPostMessage(msg, "*");
        };
      })();
    </script>
  </body>
</html>`;
}

export async function launchBrowser(): Promise<Browser> {
  return chromium.launch({ headless: true });
}

export async function createGamePage(
  browser: Browser | BrowserContext,
  bundleCode: string,
  stylesCss: string,
  assetMap?: Record<string, string>,
): Promise<Page> {
  const context =
    "newContext" in browser ? await browser.newContext({ viewport: MOBILE_VIEWPORT }) : browser;
  const page = await context.newPage();

  await page.setContent(createEvalPageHtml(stylesCss), { waitUntil: "domcontentloaded" });

  await page.evaluate(
    ({ code, assets }) => {
      window.postMessage(
        {
          type: "INIT",
          bundleCode: code,
          matchId: 0,
          playerId: 1,
          gameTitle: "Eval Game",
          assetMap: assets,
          apiUrl: "",
        },
        "*",
      );
    },
    { code: bundleCode, assets: assetMap ?? {} },
  );

  try {
    await page.waitForFunction(
      () => (window as unknown as Record<string, unknown>).__EVAL_MOUNTED__ === true,
      { timeout: 10_000 },
    );
  } catch {
    const error = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__EVAL_ERROR__,
    );
    logger.warn("Game bundle did not mount within timeout", { error });
  }

  return page;
}

export async function pushState(
  page: Page,
  observation: GameObservation,
  viewerId: number,
): Promise<void> {
  await page.evaluate(
    ({ state, actions, isComplete, results, viewerId: vid }) => {
      window.postMessage(
        {
          type: "STATE_UPDATE",
          gameState: state,
          isComplete: isComplete,
          results: results ?? null,
          viewerId: vid,
          actions: actions ?? [],
        },
        "*",
      );
    },
    {
      state: observation.clientState ?? observation.state,
      actions: observation.actions ?? [],
      isComplete: observation.complete,
      results: observation.results ?? null,
      viewerId,
    },
  );

  await page.waitForTimeout(RENDER_SETTLE_MS);
}

export interface PendingAction {
  actionName: string;
  data: unknown;
}

export async function clearPendingAction(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).__EVAL_PENDING_ACTION__ = null;
  });
}

export async function waitForPendingAction(
  page: Page,
  timeoutMs: number,
): Promise<PendingAction | null> {
  try {
    await page.waitForFunction(
      () => (window as unknown as Record<string, unknown>).__EVAL_PENDING_ACTION__ != null,
      { timeout: timeoutMs },
    );
    const action = await page.evaluate(() => {
      const pending = (window as unknown as Record<string, unknown>).__EVAL_PENDING_ACTION__ as {
        actionName: string;
        data: unknown;
      } | null;
      (window as unknown as Record<string, unknown>).__EVAL_PENDING_ACTION__ = null;
      return pending;
    });
    return action;
  } catch {
    return null;
  }
}

export interface DiscoveredElement {
  id: number;
  tag: string;
  text: string;
  bounds: { x: number; y: number; width: number; height: number };
}

export async function discoverElements(page: Page): Promise<DiscoveredElement[]> {
  return page.evaluate(() => {
    const results: Array<{
      tag: string;
      text: string;
      bounds: { x: number; y: number; width: number; height: number };
    }> = [];
    const seen = new Set<Element>();

    const root = document.getElementById("react-game-root");
    if (!root) return [];

    const queue: Element[] = [root];
    while (queue.length > 0) {
      const el = queue.shift()!;
      if (seen.has(el)) continue;
      const style = getComputedStyle(el as HTMLElement);
      if (style.display === "none" || style.visibility === "hidden") continue;

      if (style.cursor === "pointer") {
        seen.add(el);
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          results.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || "").trim().slice(0, 40),
            bounds: {
              x: Math.round(rect.x),
              y: Math.round(rect.y),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            },
          });
        }
        continue;
      }

      for (let i = 0; i < el.children.length; i++) {
        queue.push(el.children[i]);
      }
    }
    return results.map((el, i) => ({ id: i + 1, ...el }));
  });
}

export async function screenshot(page: Page): Promise<string> {
  const buffer = await page.screenshot({ type: "png" });
  return buffer.toString("base64");
}

export async function closeBrowser(browser: Browser): Promise<void> {
  await browser.close();
}
