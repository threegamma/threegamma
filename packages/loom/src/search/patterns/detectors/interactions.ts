import type { PatternDetector } from "../types";

export const interactionDetectors: PatternDetector[] = [
  {
    id: "drag-and-drop",
    category: "interactions",
    label: "Drag-and-drop",
    detect: (g) => g.imports("DragDropProvider") || g.imports("DragAndDropProvider"),
    searchEntry: {
      description: [
        "Drag-and-drop piece movement is provided out of the box with DragAndDropProvider in loom-client.",
        "Import DragAndDropProvider, useDraggable, useDroppable, DragEndEvent, and useAction.",
        "Wrap game in <DragAndDropProvider onDragEnd={handleDragEnd}>. Use useDraggable({ id }) on moveable pieces — returns { ref }. Use useDroppable({ id, disabled }) on targets — returns { ref, isDropTarget }.",
        "In handleDragEnd(event: DragEndEvent): check event.canceled, extract event.operation.source.id and event.operation.target.id, then call action().",
        "DragAndDropProvider uses sensible defaults for drag-and-drop interactions. Override with custom plugins if explicitly needed.",
      ].join(" "),
      apis: ["DragAndDropProvider", "useDraggable", "useDroppable", "DragEndEvent", "useAction"],
      agentsMdSection: "Drag-and-drop interactions",
    },
  },
  {
    id: "drag-selection",
    category: "interactions",
    label: "Drag-selection",
    detect: (g) =>
      g.sourceIncludes("onPointerDown") &&
      g.sourceIncludes("onPointerMove") &&
      g.sourceIncludes("onPointerUp"),
    searchEntry: {
      description:
        "Drag-selection using pointer events for rectangular, spatial or path selection. Use onPointerDown to start, onPointerMove to extend, onPointerUp to finalize. Use setPointerCapture for reliable tracking. Track drag state in Zustand store with start/current indices. Works for grid selection, area marking, and swipe-to-select interactions.",
      apis: ["onPointerDown", "onPointerMove", "onPointerUp", "useAction"],
    },
  },
  {
    id: "optimistic-updates",
    category: "interactions",
    label: "Optimistic updates (Zustand store)",
    detect: (g) => g.sourceIncludes("create<") && g.sourceIncludes("sync"),
    searchEntry: {
      description:
        "Optimistic UI updates using Zustand store. Update local state immediately on user action, send action to server, then reconcile when server state arrives via sync(). Use for card plays, piece moves, and any action needing immediate feedback. When optimistic updates drive animations, track a pending flag — timer-driven animation transitions must not advance past the pending phase before the server confirms, or elements will visually snap back to pre-action positions.",
      apis: ["useGameState", "useAction"],
      agentsMdSection: "How player actions work",
    },
  },
  {
    id: "card-fly-animation",
    category: "interactions",
    label: "Card fly animation",
    detect: (g) => g.imports("useCardFly"),
    searchEntry: {
      description:
        "Animated card movement between positions. Use useCardFly from loom-client to animate cards flying from hand to discard pile or between zones. Register targets with registerTarget, trigger with fly().",
      apis: ["useCardFly", "CardFlyProvider"],
    },
  },
  {
    id: "live-countdown",
    category: "interactions",
    label: "Live countdown timer",
    detect: (g) =>
      g.sourceIncludes("timerStartedAt") &&
      g.sourceIncludes("Date.now()") &&
      g.sourceIncludes("setInterval"),
    searchEntry: {
      description:
        "Live countdown timer with automatic game end. Store start timestamp from services.date.now() in state, send to client via clientState. Client counts down with setInterval and Date.now(), dispatches an action when time expires. Server validates elapsed time as a safeguard.",
      apis: ["services.date.now", "useAction", "setInterval"],
    },
  },
  {
    id: "real-time-elements",
    category: "interactions",
    label: "Real-time game elements (useTimedWindow)",
    detect: (g) => g.imports("useTimedWindow"),
    searchEntry: {
      description:
        "Real-time game elements that appear, disappear, or change on a timer. For reaction games, speed rounds, timed targets, pop-up entities, quick-time events, auction countdowns, or any game where things happen automatically based on elapsed time. Use useTimedWindow from loom-client — server schedules events with timestamps, client derives visibility and reports expiration. Do not use raw setTimeout for timed game elements.",
      apis: ["useTimedWindow", "useAction", "services.date.now"],
      agentsMdSection: "Real-time client interactions",
    },
  },
  {
    id: "swipe-gesture",
    category: "interactions",
    label: "Swipe gesture (useSwipe)",
    detect: (g) => g.imports("useSwipe"),
    searchEntry: {
      description:
        "Cardinal swipe gesture for directional actions like tile swapping, card flicking, or directional selection. Import useSwipe from loom-client — returns a bind function to spread on the target element. Detects swipe direction (dx/dy) vs tap using @use-gesture/react. Pair with touch-none CSS class on the element.",
      apis: ["useSwipe", "SwipeDirection"],
    },
  },
  {
    id: "cascade-animation",
    category: "interactions",
    label: "Cascade animation (client replay)",
    detect: (g) =>
      g.sourceIncludes("cascade") &&
      g.sourceIncludes("boardAfter") &&
      g.sourceIncludes("waveIndex"),
    searchEntry: {
      description:
        "Multi-step cascade animations driven by a server-provided log. Server resolves the full chain (match → remove → gravity → fill, repeating for combos) in a single action, returns an array of CascadeWave objects with matchedIds and boardAfter snapshots. Client replays waves sequentially using setTimeout, advancing through matching → settling phases with Framer Motion transitions for removal, fall, and fill animations.",
      apis: ["useGameState", "AnimatePresence", "motion"],
    },
  },
  {
    id: "image-overlay-interaction",
    category: "interactions",
    label: "Interactive overlays on scene images",
    detect: (g) =>
      g.imports("Image") &&
      g.sourceContains(/absolute.*inset-0/) &&
      g.sourceIncludes("pointer-events-none"),
    searchEntry: {
      description:
        "Overlay interactive buttons on top of a scene or background image. Use the Image component (which has pointer-events-none) for the background layer with absolute inset-0, then place interactive elements as siblings with higher z-index. For positioned hotspots, use absolute positioning with percentage coordinates. Never use raw <img> tags for scene backgrounds — use the Image component which automatically passes through pointer events.",
      apis: ["Image", "useAsset", "useAction"],
    },
  },
  {
    id: "framer-motion",
    category: "interactions",
    label: "Framer Motion animations",
    detect: (g) => g.sourceIncludes("framer-motion") || g.sourceIncludes("motion."),
    searchEntry: {
      description:
        "State-driven animations using Framer Motion. Use motion components, AnimatePresence, and layoutId for piece movement, reveal transitions, and state change animations. Keep transitions 150-400ms.",
      apis: ["motion", "AnimatePresence", "layoutId"],
    },
  },
  {
    id: "tutorial-hints",
    category: "interactions",
    label: "Tutorial hints",
    detect: (g) => g.imports("useTutorialHints"),
    searchEntry: {
      description:
        "In-game tutorial system with step-by-step hints. Use useTutorialHints from loom-client to register hints that spotlight UI elements and guide new players. Pass an array of { id, hint } objects where id matches a DOM element's id attribute. The TutorialOverlay automatically highlights elements and shows hint text.",
      apis: ["useTutorialHints"],
      agentsMdSection: "How to add tutorial hints",
    },
  },
];
