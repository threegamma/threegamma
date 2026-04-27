import type { PatternDetector } from "../types";

export const inputDetectors: PatternDetector[] = [
  {
    id: "text-input",
    category: "input",
    label: "Text input via action",
    detect: (g) =>
      g.sourceContains(/action\s*\(\s*["']guess/) ||
      g.sourceContains(/action\s*\(\s*["']submit/) ||
      g.sourceContains(/actionName\s*===\s*["']guess/),
    searchEntry: {
      description:
        "Free text entry for player answers, guesses, or names. Client collects text input (keyboard or text field) and sends via useAction. Server handles in onAction.",
      apis: ["useAction"],
      agentsMdSection: "How player actions work",
    },
  },
  {
    id: "options-buttons",
    category: "input",
    label: "Options / button selection",
    detect: (g) =>
      g.sourceContains(/action\s*\(\s*["'](?:select|choose|pick|answer)/) ||
      g.sourceContains(/actionName\s*===\s*["'](?:select|choose|pick)/),
    searchEntry: {
      description:
        "Selecting from a fixed set of options using buttons. Render option buttons mapped from state, send selection via useAction on click. Use for color pickers, category selectors, multiple-choice answers, and action menus.",
      apis: ["useAction", "Button"],
      agentsMdSection: "How player actions work",
    },
  },
  {
    id: "multi-select",
    category: "input",
    label: "Multi-select (pick N, then confirm)",
    detect: (g) =>
      g.sourceContains(/selected\w*\.(?:includes|has|size|length)/) &&
      g.sourceContains(/action\s*\(\s*["'](?:submit|confirm|guess)/),
    searchEntry: {
      description:
        "Selecting multiple items before confirming a group choice. Track selected items in client state (array or Set), toggle on tap, validate count, then send selection via useAction on confirm. Use for group selection, card multi-pick, and batch actions.",
      apis: ["useAction", "useGameState"],
    },
  },
  {
    id: "grid-cell-selection",
    category: "input",
    label: "Grid cell selection / placement",
    detect: (g) =>
      g.sourceContains(/(?:row|col|cell|position|coord).*onClick/) ||
      g.sourceContains(/onClick.*(?:row|col|cell|position|coord)/),
    searchEntry: {
      description:
        "Clicking or tapping cells on a grid to place pieces, mark positions, or make selections. Render a grid with onClick handlers per cell, send cell coordinates or ID via useAction. Highlight valid moves by computing them in clientState.",
      apis: ["useAction", "useGameState"],
    },
  },
  {
    id: "path-trace-selection",
    category: "input",
    label: "Path / trace selection (multi-cell sequence)",
    detect: (g) =>
      (g.sourceContains(/selectedPath|tracePath|dragPath/) && g.sourceContains(/onPointer/)) ||
      g.sourceContains(/path:\s*number\[\]/),
    searchEntry: {
      description:
        "Tracing a path through grid cells (Boggle, word search, connect-the-dots). Client tracks the path via pointer/drag events and sends the cell sequence via useAction. Server must declare the action with input constraints (select type listing valid cell indices) so bots can provide a path. Do NOT use data: { path: [] } as a template — bots treat data as a complete prefilled payload. Use something like 'input: { path: { type: 'select', options: gridCells, min: 3, max: 16 } }' instead.",
      apis: ["useAction", "InputConstraints"],
      agentsMdSection: "Input constraints for free-form actions",
    },
  },
  {
    id: "selected-state-toggle",
    category: "input",
    label: "Selected state toggle",
    detect: (g) =>
      g.sourceContains(/setSelected|toggleSelect/) ||
      g.sourceContains(/isSelected.*\?/) ||
      g.sourceContains(/selected.*===.*id/),
    searchEntry: {
      description:
        "Tap to select or deselect items with visual feedback. Toggle a selected state in client store on tap, show visual ring/highlight on selected items. Use for multi-step selection, card picking, and item highlighting before confirming an action.",
      apis: ["useAction"],
    },
  },
  {
    id: "number-input",
    category: "input",
    label: "Number / digit input",
    detect: (g) =>
      g.importsAny("NumericKeyboard", "DigitsKeyboard") ||
      g.sourceContains(/action\s*\(\s*["'](?:bid|wager|bet)/) ||
      g.sourceContains(/actionName\s*===\s*["'](?:bid|wager|bet)/),
    searchEntry: {
      description:
        "Numeric value entry for bidding, scoring, or quantity input. Use NumericKeyboard or DigitsKeyboard from loom-client, or a custom number picker. Send numeric value via useAction.",
      apis: ["NumericKeyboard", "DigitsKeyboard", "useAction"],
    },
  },
  {
    id: "grid-swap",
    category: "input",
    label: "Grid swap (match-3 / tile slide)",
    detect: (g) =>
      g.sourceContains(/action\s*\(\s*["']swap/) ||
      g.sourceContains(/name:\s*["']swap["']/) ||
      g.sourceContains(/\.name\s*===\s*["']swap/),
    searchEntry: {
      description:
        "Swap adjacent grid cells to trigger matches or rearrange a board. Use useSwipe for directional swipe gestures, plus tap-to-select fallback. Validate adjacency server-side, resolve effects (matches, cascades), return final board.",
      apis: ["useSwipe", "useAction"],
    },
  },
  {
    id: "reorder-ranking",
    category: "input",
    label: "Reorder / ranking (drag list)",
    detect: (g) =>
      g.sourceContains(/SortableContext|useSortable/) ||
      g.sourceContains(/action\s*\(\s*["'](?:reorder|rank|order)/),
    searchEntry: {
      description:
        "Drag items to reorder a list or rank items in order. Use @dnd-kit/sortable for drag-to-reorder lists. Send final ordering via useAction on confirm. Use for ranking games, priority sorting, and preference ordering.",
      apis: ["useAction"],
    },
  },
];
