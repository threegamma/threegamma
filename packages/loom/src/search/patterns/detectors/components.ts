import type { PatternDetector } from "../types";

export const componentDetectors: PatternDetector[] = [
  {
    id: "playing-cards",
    category: "components",
    label: "Playing cards (Card + Fan)",
    detect: (g) => g.imports("createStandardDeck") || g.imports("Card"),
    searchEntry: {
      description:
        "Card game with standard playing cards, dealing hands, draw piles, and discard piles. Use createStandardDeck() for deck creation, StandardCardData for card state. Render with Card, Fan, EmptyCardSlot, CountBadge from loom-client. Use useCardFly for card animations.",
      apis: [
        "createStandardDeck",
        "StandardCardData",
        "Card",
        "Fan",
        "EmptyCardSlot",
        "CountBadge",
        "useCardFly",
        "deal",
        "shuffle",
      ],
    },
  },
  {
    id: "keyboard-input",
    category: "components",
    label: "Keyboard input",
    detect: (g) =>
      g.importsAny(
        "AlphaKeyboard",
        "AlphaSpaceKeyboard",
        "DigitsKeyboard",
        "LettersKeyboard",
        "NumericKeyboard",
      ),
    searchEntry: {
      description:
        "On-screen keyboard for letter/number input. Use AlphaKeyboard for A-Z, AlphaSpaceKeyboard for letters + space, DigitsKeyboard for 0-9. Pass to GameShell keyboardArea prop.",
      apis: [
        "AlphaKeyboard",
        "AlphaSpaceKeyboard",
        "DigitsKeyboard",
        "NumericKeyboard",
        "GameShell",
      ],
    },
  },
  {
    id: "game-shell-layout",
    category: "components",
    label: "GameShell layout",
    detect: (g) => g.imports("GameShell"),
    searchEntry: {
      description:
        "Game layout shell with header and game canvas. Use GameShell with headerContent, keyboardArea props. Children define the full game layout.",
      apis: ["GameShell"],
      agentsMdSection: "GameShell layout",
    },
  },
  {
    id: "loading-overlay",
    category: "components",
    label: "Loading overlay",
    detect: (g) => g.imports("LoadingOverlay"),
    searchEntry: {
      description:
        "Loading screens, loading states, or spinner overlays shown while waiting for LLM calls or slow server-side operations. Import LoadingOverlay from loom-client. Use the client-side isSubmitting Zustand pattern — onAction is atomic so server-side state flags won't reach the client. Add isSubmitting to the Zustand store, set true before dispatching the action, reset to false in sync(). Bind LoadingOverlay visible prop to isSubmitting.",
      apis: ["LoadingOverlay", "useAction"],
      agentsMdSection: "Loading Overlay for Server-Side Operations",
    },
  },
  {
    id: "modal",
    category: "components",
    label: "Modal overlay",
    detect: (g) => g.imports("Modal"),
    searchEntry: {
      description:
        "Modal dialog for informational overlays, confirmation dialogs, settings, and dismissible popups. Import Modal from loom-client with open, onClose, optional title, and children. Handles backdrop overlay, tap-to-dismiss, entry/exit animation, and z-indexing.",
      apis: ["Modal"],
    },
  },
  {
    id: "turn-indicator",
    category: "components",
    label: "TurnIndicator",
    detect: (g) => g.imports("TurnIndicator"),
    searchEntry: {
      description:
        "Animated turn label with transitions between player names. Use TurnIndicator with AnimatePresence for clean turn-label transitions.",
      apis: ["TurnIndicator"],
    },
  },
];
