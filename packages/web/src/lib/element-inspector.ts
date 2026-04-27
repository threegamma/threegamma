/**
 * Element inspector for React render mode games.
 *
 * Injected into the game iframe to provide Chrome DevTools-style element
 * selection. Captures DOM metadata (tag, classes, text, structure) for the
 * selected element and sends it to the parent via postMessage.
 */

import iframeScript from "./element-inspector-iframe.js?raw";

export interface InspectedElement {
  html: string;
  parentHtml: string;
  tag: string;
  classNames: string[];
  textContent: string;
  ariaLabel: string;
  ancestorChain: string;
  rect: { top: number; left: number; width: number; height: number };
  thumbnailDataUrl?: string;
}

const TAG_LABELS: Record<string, string> = {
  button: "Button",
  input: "Input field",
  img: "Image",
  a: "Link",
  h1: "Heading",
  h2: "Heading",
  h3: "Heading",
  select: "Dropdown",
  svg: "Icon",
};

/** Human-readable label for an inspected element (for UI display) */
export function humanLabel(element: InspectedElement): string {
  const MAX_LEN = 50;

  const aria = element.ariaLabel?.trim();
  if (aria) {
    return aria.length > MAX_LEN ? `${aria.slice(0, MAX_LEN)}…` : aria;
  }

  const text = element.textContent?.trim();
  if (text) {
    const truncated = text.length > MAX_LEN ? `${text.slice(0, MAX_LEN)}…` : text;
    return `"${truncated}"`;
  }

  return TAG_LABELS[element.tag] || "Selected element";
}

/**
 * Format an InspectedElement into a text block for the agent.
 * This is the contract between the UI and the agent prompt —
 * if we later capture more metadata (fiber, source location),
 * update this function and the agent prompt instructions.
 */
export function formatInspectedElementContext(element: InspectedElement): string {
  const lines: string[] = ["[Inspected Element]"];
  if (element.ariaLabel) {
    lines.push(`aria-label: "${element.ariaLabel}"`);
  }
  lines.push(`Tag: <${element.tag}>`);
  if (element.classNames.length > 0) {
    lines.push(`Classes: ${element.classNames.join(" ")}`);
  }
  if (element.textContent) {
    lines.push(`Text: "${element.textContent}"`);
  }
  lines.push(`Ancestor chain: ${element.ancestorChain}`);
  lines.push(`HTML: ${element.html}`);
  if (element.parentHtml) {
    lines.push(`Parent HTML: ${element.parentHtml}`);
  }
  return lines.join("\n");
}

/**
 * Inline script source that runs inside the game iframe.
 * Self-contained — no imports, no dependencies on the host page.
 *
 * Listens for:
 *   { type: "INSPECT_MODE", enabled: boolean }
 *
 * Emits:
 *   { type: "ELEMENT_INSPECTED", element: InspectedElement }
 */
export const ELEMENT_INSPECTOR_SCRIPT = iframeScript;
