import {
  cn,
  confetti,
  GameShell,
  useAction,
  useGameState,
  useSwipe,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CandyCrushAction, CandyCrushClientState, Cell } from "../state";
import { useCandyCrushStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-grid", hint: "Swipe to swap adjacent candies. Match 3 or more to clear them!" },
  { id: "tutorial-header", hint: "Clear candies to score points before you run out of moves." },
];

const SWAP_MS = 300;
const MATCH_MS = 500;
const SETTLE_MS = 500;
const BOUNCE_MS = 300;

export default function CandyCrushClient() {
  const { state, viewerId, isComplete } = useGameState<CandyCrushClientState>();
  const sync = useCandyCrushStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  useEffect(() => {
    if (state) sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  if (!state) return null;

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex items-center justify-center h-full p-4">
        <CandyGrid />
      </div>
    </GameShell>
  );
}

function HeaderContent() {
  const score = useCandyCrushStore((s) => s.displayScore);
  const state = useCandyCrushStore((s) => s.state);
  if (!state) return null;

  const movesLeft = state.maxMoves - state.moves;
  const urgent = movesLeft <= 5 && movesLeft > 0;

  return (
    <div
      id="tutorial-header"
      className="flex items-center justify-between w-full px-2 text-sm font-medium"
    >
      <motion.span
        className="text-game-contrast font-bold"
        key={score}
        initial={{ scale: 1.3 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 15 }}
      >
        Score: {score.toLocaleString()}
      </motion.span>
      <span
        className={cn("text-game-contrast/80", urgent && "text-game-error font-bold animate-pulse")}
      >
        {movesLeft} moves left
      </span>
    </div>
  );
}

function CandyGrid() {
  const displayCells = useCandyCrushStore((s) => s.displayCells);
  const gridSize = useCandyCrushStore((s) => s.gridSize);
  const animPhase = useCandyCrushStore((s) => s.animPhase);
  const advance = useCandyCrushStore((s) => s.advance);
  const dispatch = useAction<CandyCrushAction>();
  const selectCell = useCandyCrushStore((s) => s.selectCell);
  const localSelectedId = useCandyCrushStore((s) => s.localSelectedId);
  const isComplete = useCandyCrushStore((s) => s.isComplete);
  const waveIndex = useCandyCrushStore((s) => s.waveIndex);
  const cascadeId = useCandyCrushStore((s) => s.cascadeId);
  const startSwap = useCandyCrushStore((s) => s.startSwap);
  const scoreFloaters = useCandyCrushStore((s) => s.scoreFloaters);
  const shakeIntensity = useCandyCrushStore((s) => s.shakeIntensity);
  const clearShake = useCandyCrushStore((s) => s.clearShake);
  const removeFloater = useCandyCrushStore((s) => s.removeFloater);
  const matchedIds = useCandyCrushStore((s) => s.matchedIds);

  const canInteract = animPhase === "idle" && !isComplete;

  const containerRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setCellSize((w - (gridSize - 1) * 4) / gridSize);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [gridSize]);

  useEffect(() => {
    if (animPhase === "idle") return;
    const delay =
      animPhase === "swapping"
        ? SWAP_MS
        : animPhase === "matching"
          ? MATCH_MS
          : animPhase === "bouncing"
            ? BOUNCE_MS
            : SETTLE_MS;
    const timer = setTimeout(advance, delay);
    return () => clearTimeout(timer);
  }, [animPhase, waveIndex, cascadeId, advance]);

  // Fire confetti when a big match clears (4+ cells)
  useEffect(() => {
    if (animPhase !== "matching" || matchedIds.size < 4 || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const stride = cellSize + 4;
    const matched = displayCells.filter((c) => matchedIds.has(c.id));
    if (matched.length === 0) return;
    const avgCol = matched.reduce((s, c) => s + c.col, 0) / matched.length;
    const avgRow = matched.reduce((s, c) => s + c.row, 0) / matched.length;
    const originX = (rect.left + avgCol * stride + cellSize / 2) / window.innerWidth;
    const originY = (rect.top + avgRow * stride + cellSize / 2) / window.innerHeight;
    void confetti({
      particleCount: Math.min(matchedIds.size * 8, 60),
      spread: 50 + matchedIds.size * 5,
      origin: { x: originX, y: originY },
      startVelocity: 18,
      gravity: 1.2,
      ticks: 40,
      zIndex: 100,
      disableForReducedMotion: true,
    });
  }, [animPhase, matchedIds, displayCells, cellSize]);

  const handleSwipe = useCallback(
    (cellId: string, dx: number, dy: number) => {
      if (!canInteract) return;
      const from = displayCells.find((c) => c.id === cellId);
      if (!from) return;
      const to = displayCells.find((c) => c.row === from.row + dy && c.col === from.col + dx);
      if (!to) return;
      startSwap(cellId, to.id);
      void dispatch("swap", { fromId: cellId, toId: to.id });
    },
    [canInteract, displayCells, dispatch, startSwap],
  );

  const handleTap = useCallback(
    (cellId: string) => {
      if (!canInteract) return;
      if (localSelectedId && localSelectedId !== cellId) {
        const selected = displayCells.find((c) => c.id === localSelectedId);
        const target = displayCells.find((c) => c.id === cellId);
        if (selected && target && isAdjacent(selected, target)) {
          startSwap(localSelectedId, cellId);
          void dispatch("swap", { fromId: localSelectedId, toId: cellId });
          return;
        }
      }
      selectCell(localSelectedId === cellId ? null : cellId);
    },
    [canInteract, localSelectedId, displayCells, dispatch, selectCell, startSwap],
  );

  const gap = 4;
  const stride = cellSize + gap;
  const totalSize = cellSize * gridSize + gap * (gridSize - 1);

  const shakeX = useMemo(() => {
    if (shakeIntensity <= 0) return 0;
    const n = shakeIntensity * 3;
    return [0, -n, n, -n * 0.7, n * 0.7, -n * 0.3, 0];
  }, [shakeIntensity]);

  return (
    <motion.div
      ref={containerRef}
      id="tutorial-grid"
      className="w-full max-w-sm mx-auto relative"
      style={{ paddingBottom: cellSize > 0 ? totalSize : "100%" }}
      animate={{ x: shakeX }}
      transition={shakeIntensity > 0 ? { duration: 0.35, ease: "easeInOut" } : { duration: 0 }}
      onAnimationComplete={shakeIntensity > 0 ? clearShake : undefined}
    >
      <AnimatePresence>
        {cellSize > 0 &&
          displayCells.map((cell) => (
            <CandyCell
              key={cell.id}
              cell={cell}
              cellSize={cellSize}
              gap={gap}
              onTap={handleTap}
              onSwipe={handleSwipe}
              interactive={canInteract}
            />
          ))}
      </AnimatePresence>

      <AnimatePresence>
        {scoreFloaters.map((f) => (
          <ScoreFloater
            key={f.id}
            floater={f}
            stride={stride}
            cellSize={cellSize}
            onDone={removeFloater}
            combo={f.combo}
          />
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

function ScoreFloater({
  floater,
  stride,
  cellSize,
  onDone,
  combo,
}: {
  floater: { id: string; x: number; y: number; score: number };
  stride: number;
  cellSize: number;
  onDone: (id: string) => void;
  combo: number;
}) {
  const isCombo = combo >= 2;
  return (
    <motion.div
      className={cn(
        "absolute pointer-events-none z-30 font-extrabold drop-shadow-md",
        isCombo ? "text-game-error text-xl" : "text-game-primary text-lg",
      )}
      style={{
        left: floater.x * stride + cellSize / 2,
        top: floater.y * stride,
        transform: "translateX(-50%)",
      }}
      initial={{ y: 0, opacity: 1, scale: isCombo ? 0.4 : 0.6 }}
      animate={{ y: -44, opacity: 0, scale: isCombo ? 1.4 : 1.1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      onAnimationComplete={() => onDone(floater.id)}
    >
      {isCombo ? `${combo}x +${floater.score}` : `+${floater.score}`}
    </motion.div>
  );
}

interface CandyCellProps {
  cell: Cell;
  cellSize: number;
  gap: number;
  onTap: (id: string) => void;
  onSwipe: (id: string, dx: number, dy: number) => void;
  interactive: boolean;
}

function CandyCell({ cell, cellSize, gap, onTap, onSwipe, interactive }: CandyCellProps) {
  const localSelectedId = useCandyCrushStore((s) => s.localSelectedId);
  const matchedIds = useCandyCrushStore((s) => s.matchedIds);
  const fallDistance = useCandyCrushStore((s) => s.fallDistances.get(cell.id) ?? 0);
  const isNew = useCandyCrushStore((s) => s.newCellIds.has(cell.id));
  const animPhase = useCandyCrushStore((s) => s.animPhase);

  const isSelected = localSelectedId === cell.id;
  const isMatched = matchedIds.has(cell.id);
  const isSettling = animPhase === "settling" || animPhase === "idle";

  const stride = cellSize + gap;
  const x = cell.col * stride;
  const y = cell.row * stride;
  const enterY =
    isNew && isSettling
      ? -(cell.row + 1) * stride
      : fallDistance > 0 && isSettling
        ? -fallDistance * stride
        : 0;

  const swipeHandler = useCallback(
    ({ dx, dy }: { dx: number; dy: number }) => onSwipe(cell.id, dx, dy),
    [cell.id, onSwipe],
  );
  const tapHandler = useCallback(() => onTap(cell.id), [cell.id, onTap]);

  const bind = useSwipe({
    onSwipe: swipeHandler,
    onTap: tapHandler,
    disabled: !interactive,
  });

  const fontSize = useMemo(() => Math.max(16, cellSize * 0.55), [cellSize]);

  return (
    <motion.div
      {...bind()}
      className={cn(
        "absolute rounded-xl flex items-center justify-center select-none touch-none",
        "bg-game-secondary shadow-sm",
        isSelected && "ring-4 ring-game-primary ring-offset-1 ring-offset-game-surface z-10",
        isMatched && "z-20",
        interactive && "cursor-pointer",
      )}
      style={{ width: cellSize, height: cellSize }}
      initial={{ x, y: y + enterY, opacity: enterY !== 0 ? 0 : 1 }}
      animate={{
        x,
        y,
        opacity: 1,
        scale: isMatched ? [1, 1.3, 0.9, 1.2] : isSelected ? 1.05 : 1,
        rotate: isMatched ? [0, -8, 8, -4, 0] : 0,
      }}
      exit={{
        scale: [1.4, 0],
        opacity: [1, 0],
        rotate: [0, 15],
        transition: { duration: 0.3, ease: "easeIn" },
      }}
      transition={
        enterY !== 0
          ? {
              type: "spring",
              stiffness: 280,
              damping: 18,
              mass: 0.8,
              delay: isNew ? cell.col * 0.04 : 0,
            }
          : isMatched
            ? { duration: 0.4 }
            : { type: "spring", stiffness: 400, damping: 30 }
      }
      whileTap={interactive ? { scale: 0.9 } : undefined}
    >
      <span style={{ fontSize }}>{cell.type}</span>
    </motion.div>
  );
}

function isAdjacent(a: Cell, b: Cell): boolean {
  return (
    (Math.abs(a.row - b.row) === 1 && a.col === b.col) ||
    (a.row === b.row && Math.abs(a.col - b.col) === 1)
  );
}
