/**
 * Element inspector script injected into game iframes.
 *
 * Provides Chrome DevTools-style element selection: hover to highlight,
 * click to capture metadata. Runs in complete isolation from the parent
 * React app.
 *
 * Protocol:
 *   Parent → Iframe: { type: "INSPECT_MODE", enabled: boolean }
 *   Iframe → Parent: { type: "ELEMENT_INSPECTED", element: InspectedElement }
 */
(() => {
  let active = false;
  let overlay = null;
  let highlightEl = null;
  let lastTarget = null;

  // ─────────────────────────────────────────────────────────────────────────────
  // Overlay management
  // ─────────────────────────────────────────────────────────────────────────────

  function createOverlay() {
    if (overlay) return;

    // Invisible full-screen layer that intercepts all mouse events.
    // z-index is max 32-bit int to ensure it's always on top.
    overlay = document.createElement("div");
    overlay.id = "__element-inspector-overlay";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;cursor:crosshair;pointer-events:auto;";

    // Blue highlight box that follows the cursor.
    // pointer-events:none lets clicks pass through to the overlay.
    highlightEl = document.createElement("div");
    highlightEl.id = "__element-inspector-highlight";
    highlightEl.style.cssText =
      "position:fixed;pointer-events:none;border:2px solid #0ea5e9;background:rgba(14,165,233,0.1);z-index:2147483646;transition:all 0.05s ease;display:none;";

    document.body.appendChild(highlightEl);
    document.body.appendChild(overlay);

    overlay.addEventListener("mousemove", onMouseMove, true);
    overlay.addEventListener("click", onClick, true);
    overlay.addEventListener(
      "contextmenu",
      (e) => {
        e.preventDefault();
      },
      true,
    );
  }

  function removeOverlay() {
    if (overlay) {
      overlay.removeEventListener("mousemove", onMouseMove, true);
      overlay.removeEventListener("click", onClick, true);
      overlay.remove();
      overlay = null;
    }
    if (highlightEl) {
      highlightEl.remove();
      highlightEl = null;
    }
    lastTarget = null;
  }

  /**
   * Find the actual element under the cursor by temporarily disabling
   * pointer events on the overlay. This is synchronous so no visual flicker.
   */
  function getElementUnderOverlay(e) {
    overlay.style.pointerEvents = "none";
    const el = document.elementFromPoint(e.clientX, e.clientY);
    overlay.style.pointerEvents = "auto";
    if (
      el &&
      (el.id === "__element-inspector-overlay" || el.id === "__element-inspector-highlight")
    ) {
      return null;
    }
    return el;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Event handlers
  // ─────────────────────────────────────────────────────────────────────────────

  function onMouseMove(e) {
    const target = getElementUnderOverlay(e);
    if (!target || target === lastTarget) return;
    lastTarget = target;
    const rect = target.getBoundingClientRect();
    highlightEl.style.display = "block";
    highlightEl.style.top = `${rect.top}px`;
    highlightEl.style.left = `${rect.left}px`;
    highlightEl.style.width = `${rect.width}px`;
    highlightEl.style.height = `${rect.height}px`;
  }

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    const target = getElementUnderOverlay(e);
    if (!target) return;
    try {
      const metadata = captureElementMetadata(target);
      // Thumbnail is async; send metadata even if it fails
      captureThumbnail(target)
        .then((dataUrl) => {
          metadata.thumbnailDataUrl = dataUrl;
        })
        .catch(() => {})
        .finally(() => {
          window.parent.postMessage({ type: "ELEMENT_INSPECTED", element: metadata }, "*");
        });
    } catch (err) {
      console.error("[element-inspector] Failed to capture element:", err);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Thumbnail capture
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Generate a PNG thumbnail of the element using SVG foreignObject.
   *
   * Limitations:
   * - External images won't render (cross-origin)
   * - Custom fonts won't apply
   * - CSS variables resolve to nothing
   * - Pseudo-elements (::before/::after) aren't captured
   */
  function captureThumbnail(el) {
    return new Promise((resolve) => {
      const rect = el.getBoundingClientRect();
      const PAD = 4;
      const captureW = rect.width + PAD * 2;
      const captureH = rect.height + PAD * 2;
      const MAX_SIZE = 800;
      const scale = Math.min(MAX_SIZE / captureW, MAX_SIZE / captureH, 1);
      const w = Math.ceil(captureW * scale);
      const h = Math.ceil(captureH * scale);
      if (w < 1 || h < 1) {
        resolve("");
        return;
      }

      // Clone and inline styles (CSS won't apply inside SVG foreignObject)
      const clone = el.cloneNode(true);
      inlineStyles(el, clone);
      clone.style.margin = `${PAD}px`;
      clone.style.position = "static";
      clone.style.boxSizing = "border-box";

      const wrapper = document.createElement("div");
      wrapper.style.cssText = `width:${captureW}px;height:${captureH}px;background:#fff;`;
      wrapper.appendChild(clone);

      // Wrap HTML in SVG foreignObject, render to Image, draw to Canvas
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        captureW +
        '" height="' +
        captureH +
        '">' +
        '<foreignObject width="100%" height="100%">' +
        '<div xmlns="http://www.w3.org/1999/xhtml">' +
        wrapper.outerHTML +
        "</div>" +
        "</foreignObject></svg>";

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve("");
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => {
        resolve("");
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
  }

  /**
   * Recursively copy computed styles to inline styles.
   * Required because CSS doesn't apply inside SVG foreignObject.
   */
  function inlineStyles(source, target) {
    const srcComputed = window.getComputedStyle(source);
    const important = [
      "color",
      "background",
      "background-color",
      "font-size",
      "font-weight",
      "font-family",
      "border",
      "border-radius",
      "padding",
      "display",
      "flex-direction",
      "align-items",
      "justify-content",
      "gap",
      "width",
      "height",
      "line-height",
      "text-align",
      "box-shadow",
      "opacity",
    ];
    for (const prop of important) {
      const val = srcComputed.getPropertyValue(prop);
      if (val) target.style.setProperty(prop, val);
    }
    const srcChildren = source.children;
    const tgtChildren = target.children;
    for (let j = 0; j < srcChildren.length && j < tgtChildren.length; j++) {
      inlineStyles(srcChildren[j], tgtChildren[j]);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Metadata extraction
  // ─────────────────────────────────────────────────────────────────────────────

  function captureElementMetadata(el) {
    const rect = el.getBoundingClientRect();
    const html = el.outerHTML;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200);
    const ariaLabel = el.getAttribute?.("aria-label") || "";
    const chain = buildAncestorChain(el);
    const classNames = [...(el.classList || [])];

    // Include parent HTML for nesting context (unless we're at the game root)
    let parentHtml = "";
    if (el.parentElement && el.parentElement.id !== "react-game-root") {
      parentHtml = el.parentElement.outerHTML;
    }

    return {
      html: html,
      parentHtml: parentHtml,
      tag: el.tagName.toLowerCase(),
      classNames: classNames,
      textContent: text,
      ariaLabel: ariaLabel,
      ancestorChain: chain,
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    };
  }

  /**
   * Build a CSS selector-like path: "div.board > div.row > button.tile"
   * Helps the agent understand where the element sits in the component tree.
   */
  function buildAncestorChain(el) {
    const parts = [];
    let current = el;
    const gameRoot = document.getElementById("react-game-root");
    while (current && current !== document.body && current !== gameRoot) {
      const tag = current.tagName.toLowerCase();
      const cls = [...(current.classList || [])].slice(0, 2).join(".");
      parts.unshift(cls ? `${tag}.${cls}` : tag);
      current = current.parentElement;
    }
    return parts.join(" > ");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Message listener
  // ─────────────────────────────────────────────────────────────────────────────

  window.addEventListener("message", (e) => {
    const msg = e.data;
    if (!msg || msg.type !== "INSPECT_MODE") return;
    if (msg.enabled && !active) {
      active = true;
      createOverlay();
    } else if (!msg.enabled && active) {
      active = false;
      removeOverlay();
    }
  });
})();
