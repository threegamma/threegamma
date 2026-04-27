import {
  cn,
  GameShell,
  Icon,
  Timer,
  useAction,
  useActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import {
  balloon as balloonIcon,
  flash1 as flashIcon,
} from "@fifth-door/loom-client/icons/streamline-plump";
import type { IconifyIcon } from "@iconify/types";
import diamondIcon from "@iconify-icons/mdi/diamond";
import fireIcon from "@iconify-icons/mdi/fire";
import leafIcon from "@iconify-icons/mdi/leaf";
import starIcon from "@iconify-icons/mdi/star";
import targetIcon from "@iconify-icons/mdi/target";
import sunnyIcon from "@iconify-icons/mdi/white-balance-sunny";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo } from "react";
import type { MemoryClientState, MemoryMatchAction } from "../state";
import { useMemoryStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-tiles", hint: "Tap tiles to flip them. Find matching pairs of symbols." },
  { id: "tutorial-stats", hint: "Track your progress — fewer moves means a better score!" },
];

export default function MemoryMatchClient() {
  const { state, viewerId, isComplete } = useGameState<MemoryClientState>();
  const sync = useMemoryStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  useEffect(() => {
    if (state) sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  if (!state) return null;

  return (
    <GameShell
      headerContent={
        <div id="tutorial-stats">
          <HeaderContent
            moves={state.moves}
            matchedPairs={state.matchedPairs}
            totalPairs={state.totalPairs}
            timerStartedAt={state.timerStartedAt}
            isComplete={isComplete}
          />
        </div>
      }
    >
      <TileGrid />
    </GameShell>
  );
}

function HeaderContent({
  moves,
  matchedPairs,
  totalPairs,
  timerStartedAt,
  isComplete,
}: {
  moves: number;
  matchedPairs: number;
  totalPairs: number;
  timerStartedAt: number;
  isComplete: boolean;
}) {
  const elapsed = timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0;

  return (
    <div className="flex items-center justify-between w-full gap-4 text-sm font-medium">
      <span>
        {matchedPairs}/{totalPairs} pairs
      </span>
      <span>{moves} moves</span>
      <Timer elapsed={elapsed} direction={isComplete ? "frozen" : "up"} />
    </div>
  );
}

function TileGrid() {
  const state = useMemoryStore((s) => s.state);
  const pendingFlipId = useMemoryStore((s) => s.pendingFlipId);
  const flipTile = useMemoryStore((s) => s.flipTile);
  const action = useAction<MemoryMatchAction>();
  const flipActions = useActions<MemoryMatchAction>("flip");

  const flippableIds = useMemo(() => new Set(flipActions.map((a) => a.data)), [flipActions]);

  if (!state) return null;

  const handleFlip = (id: string) => {
    if (!flippableIds.has(id)) return;
    flipTile(id);
    void action("flip", id);
  };

  return (
    <div className="min-h-full flex items-center justify-center p-4 w-full">
      <div id="tutorial-tiles" className="grid grid-cols-4 gap-2 w-full max-w-sm">
        {state.tiles.map((tile) => {
          const isRevealed = tile.matched || tile.flipped || tile.id === pendingFlipId;
          const isInteractive = flippableIds.has(tile.id);
          return (
            <Tile
              key={tile.id}
              symbol={tile.symbol}
              matched={tile.matched}
              revealed={isRevealed}
              interactive={isInteractive}
              onClick={() => handleFlip(tile.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

const ICON_MAP: Record<string, IconifyIcon> = {
  star: starIcon,
  target: targetIcon,
  fire: fireIcon,
  gem: diamondIcon,
  sun: sunnyIcon,
  lightning: flashIcon,
  balloon: balloonIcon,
  leaf: leafIcon,
};

const SYMBOL_COLORS: Record<string, string> = {
  star: "text-game-symbol-star",
  target: "text-game-symbol-target",
  fire: "text-game-symbol-fire",
  gem: "text-game-symbol-gem",
  sun: "text-game-symbol-sun",
  lightning: "text-game-symbol-lightning",
  balloon: "text-game-symbol-balloon",
  leaf: "text-game-symbol-leaf",
};

function Tile({
  symbol,
  matched,
  revealed,
  interactive,
  onClick,
}: {
  symbol: string | null;
  matched: boolean;
  revealed: boolean;
  interactive: boolean;
  onClick: () => void;
}) {
  const colorClass = symbol ? (SYMBOL_COLORS[symbol] ?? "") : "";

  return (
    <motion.button
      className={cn(
        "aspect-square rounded-lg text-3xl flex items-center justify-center",
        matched
          ? "bg-game-success/20 border-2 border-game-success"
          : revealed
            ? "bg-game-interactive/20 border-2 border-game-interactive"
            : "bg-game-primary/10 border-2 border-game-border",
        interactive && "cursor-pointer active:scale-95",
      )}
      onClick={interactive ? onClick : undefined}
      whileTap={interactive ? { scale: 0.95 } : undefined}
    >
      <AnimatePresence mode="wait">
        {revealed && symbol ? (
          <motion.div
            key="symbol"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <Icon icon={ICON_MAP[symbol]} className={cn("text-3xl", colorClass)} />
          </motion.div>
        ) : (
          <motion.span
            key="hidden"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="text-game-text-muted text-lg"
          >
            ?
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
