import {
  Button,
  cn,
  GameShell,
  Icon,
  useAction,
  useActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { lighthouseLine as lighthouseLineIcon } from "@fifth-door/loom-client/icons/mingcute";
import rockIcon from "@iconify-icons/game-icons/rock";
import sailBoatIcon from "@iconify-icons/mdi/sail-boat";
import { motion } from "framer-motion";
import React from "react";
import {
  type BoardState,
  DIRECTION_ARROWS,
  getIlluminatedSet,
  getMirrorAt,
  MIRROR_SYMBOLS,
  traceBeam,
} from "../helpers";
import type {
  FixedMirror,
  LighthouseKeeperAction,
  LKClientState,
  NextLevelAction,
  PlaceAction,
  RotateAction,
} from "../state";
import { useLKStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-grid", hint: "Click on a cell to place or rotate a mirror." },
];

// ---------------------------------------------------------------------------
// Grid cell
// ---------------------------------------------------------------------------

function Cell({
  row,
  col,
  canPlace,
  canRotate,
}: {
  row: number;
  col: number;
  canPlace: boolean;
  canRotate: boolean;
}) {
  const state = useLKStore((s) => s.state);
  const placeMirror = useLKStore((s) => s.placeMirror);
  const rotateMirror = useLKStore((s) => s.rotateMirror);
  const action = useAction<LighthouseKeeperAction>();

  const board: BoardState = state;
  const illuminated = React.useMemo(() => getIlluminatedSet(board), [board]);
  const isLit = illuminated.has(`${row},${col}`);

  const isLighthouse = row === state.lighthouseRow && col === state.lighthouseCol;
  const isShip = row === state.shipRow && col === state.shipCol;
  const isRock = state.rocks.some((r) => r.row === row && r.col === col);
  const fixed = state.fixedMirrors.find((m: FixedMirror) => m.row === row && m.col === col);
  const mirror = getMirrorAt(state.mirrors, row, col);

  const handleTap = () => {
    if (canRotate && mirror) {
      rotateMirror(mirror.id);
      void action("rotate", mirror.id);
    } else if (canPlace) {
      placeMirror(row, col);
      void action("place", `cell-${row}-${col}`);
    }
  };

  let bg: string;
  if (isLighthouse) {
    bg = "bg-game-primary";
  } else if (isShip) {
    bg = state.solved ? "bg-game-success" : "bg-game-accent";
  } else if (isRock) {
    bg = "bg-game-disabled";
  } else if (isLit) {
    bg = "bg-game-highlight";
  } else {
    bg = "bg-game-secondary";
  }

  const interactive = canPlace || canRotate;

  return (
    <motion.div
      className={cn(
        "aspect-square rounded-lg flex items-center justify-center relative",
        bg,
        interactive && "cursor-pointer active:scale-95",
        mirror && "ring-1 ring-game-border",
        fixed && "ring-1 ring-game-interactive-active",
      )}
      onClick={handleTap}
      whileTap={interactive ? { scale: 0.92 } : undefined}
    >
      {isLighthouse && (
        <span className="text-lg relative">
          <Icon icon={lighthouseLineIcon} className="text-xl" />
          <span className="absolute -bottom-1 -right-1 text-[10px] font-bold text-game-primary">
            {DIRECTION_ARROWS[state.beamDirection]}
          </span>
        </span>
      )}
      {isShip && <Icon icon={sailBoatIcon} className="text-xl" />}
      {isRock && <Icon icon={rockIcon} className="text-xl" />}
      {fixed && (
        <span className="text-xl font-bold text-game-interactive-active">
          {MIRROR_SYMBOLS[fixed.orientation]}
        </span>
      )}
      {mirror && (
        <motion.span
          key={`${mirror.id}-${mirror.orientation}`}
          className="text-xl font-bold text-game-interactive"
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 20 }}
        >
          {MIRROR_SYMBOLS[mirror.orientation]}
        </motion.span>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Beam overlay
// ---------------------------------------------------------------------------

function BeamOverlay() {
  const state = useLKStore((s) => s.state);
  const board: BoardState = state;
  const { path } = React.useMemo(() => traceBeam(board), [board]);

  if (path.length < 2) return null;

  const cellPercent = 100 / state.gridSize;
  const half = cellPercent / 2;

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      {path.map((point, i) => {
        if (i === 0) return null;
        const prev = path[i - 1];
        return (
          <motion.line
            key={`beam-${i}`}
            x1={prev.col * cellPercent + half}
            y1={prev.row * cellPercent + half}
            x2={point.col * cellPercent + half}
            y2={point.row * cellPercent + half}
            stroke="var(--game-warning)"
            strokeWidth={1.2}
            strokeLinecap="round"
            opacity={0.8}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: i * 0.05, duration: 0.15 }}
          />
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Header + player area
// ---------------------------------------------------------------------------

function HeaderContent() {
  const { currentLevel, totalLevels, levelName, moves, par } = useLKStore((s) => s.state);

  return (
    <div className="flex items-center justify-between w-full px-2 text-sm">
      <span className="text-game-contrast/90 font-semibold">
        {currentLevel}/{totalLevels}: {levelName}
      </span>
      <span className="text-game-contrast/70">
        {moves} {moves === 1 ? "move" : "moves"} · par {par}
      </span>
    </div>
  );
}

function NextLevelButton() {
  const action = useAction<NextLevelAction>();
  const nextLevelActions = useActions<NextLevelAction>("nextLevel");

  if (nextLevelActions.length === 0) {
    return <div className="min-h-[44px]" />;
  }

  return (
    <div className="flex items-center justify-center min-h-[44px]">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Button onClick={() => action("nextLevel")}>Next Level</Button>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

function PuzzleGrid() {
  const gridSize = useLKStore((s) => s.state.gridSize);
  const mirrors = useLKStore((s) => s.state.mirrors);
  const placeActions = useActions<PlaceAction>("place");
  const rotateActions = useActions<RotateAction>("rotate");

  const placeCellIds = new Set(placeActions.map((a) => a.data));
  const rotateMirrorIds = new Set(rotateActions.map((a) => a.data));

  return (
    <div id="tutorial-grid" className="relative w-full max-w-xs mx-auto">
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}>
        {Array.from({ length: gridSize * gridSize }, (_, i) => {
          const row = Math.floor(i / gridSize);
          const col = i % gridSize;
          const cellId = `cell-${row}-${col}`;
          const mirror = mirrors.find((m) => m.row === row && m.col === col);
          return (
            <Cell
              key={cellId}
              row={row}
              col={col}
              canPlace={placeCellIds.has(cellId)}
              canRotate={mirror ? rotateMirrorIds.has(mirror.id) : false}
            />
          );
        })}
      </div>
      <BeamOverlay />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function LighthouseKeeperClient() {
  const { state, viewerId, isComplete } = useGameState<LKClientState>();
  const sync = useLKStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col items-center justify-center gap-4 h-full py-4 px-4">
        <PuzzleGrid />
        <NextLevelButton />
      </div>
    </GameShell>
  );
}

export default LighthouseKeeperClient;
