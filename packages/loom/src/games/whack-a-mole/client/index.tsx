import {
  GameShell,
  Image,
  Timer,
  useAction,
  useAsset,
  useGameState,
  useTimedWindow,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { ActiveMole, WhackAMoleAction, WhackAMoleClientState } from "../state";

const HOLE_COUNT = 9;

const TUTORIAL_HINTS = [
  { id: "tutorial-mole-grid", hint: "Tap moles when they pop up to whack them!" },
  { id: "tutorial-stats", hint: "Build a streak for bonus points. Don't let too many escape!" },
];

export default function WhackAMoleClient() {
  const { state, isComplete } = useGameState<WhackAMoleClientState>();
  const action = useAction<WhackAMoleAction>();
  const getAsset = useAsset();

  useTutorialHints(TUTORIAL_HINTS);

  const moleImg = getAsset("mole");
  const moleWhackedImg = getAsset("mole-whacked");
  const dirtHoleImg = getAsset("dirt-hole");

  const [whackedHoles, setWhackedHoles] = React.useState<Set<number>>(new Set());
  const [frozenWhacks, setFrozenWhacks] = React.useState<number | null>(null);
  const [frozenMisses, setFrozenMisses] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (isComplete && frozenWhacks === null && state) {
      setFrozenWhacks(state.whacks);
      setFrozenMisses(state.misses);
    }
  }, [isComplete, frozenWhacks, state]);

  const handleWhack = React.useCallback(
    (hole: number, moleId: number) => {
      if (isComplete) return;
      setWhackedHoles((prev) => new Set(prev).add(hole));
      setTimeout(() => {
        setWhackedHoles((prev) => {
          const next = new Set(prev);
          next.delete(hole);
          return next;
        });
      }, 400);
      void action("whack", { hole, moleId });
    },
    [isComplete, action],
  );

  const handleMiss = React.useCallback(
    (moleId: number) => {
      void action("mole_missed", { moleId });
    },
    [action],
  );

  if (!state) return null;

  const moleByHole = new Map<number, ActiveMole>();
  for (const mole of state.moles) {
    moleByHole.set(mole.hole, mole);
  }

  const streakLabel = state.streak >= 5 ? "x3" : state.streak >= 3 ? "x2" : null;
  const gameElapsed = state.gameStartedAt
    ? Math.max(0, Math.floor((Date.now() - state.gameStartedAt) / 1000))
    : 0;

  return (
    <GameShell
      headerContent={
        <div className="flex items-center justify-between px-4 py-1 w-full">
          <div
            id="score"
            className="text-2xl font-bold text-game-contrast tabular-nums w-16 text-left"
          >
            {state.score}
            {streakLabel && (
              <span className="ml-1 text-sm font-normal opacity-80">{streakLabel}</span>
            )}
          </div>
          <div className="text-2xl font-bold text-game-contrast tabular-nums flex items-center gap-1">
            {frozenWhacks ?? state.whacks} hit
          </div>
          <Timer
            elapsed={isComplete ? state.timerDurationSeconds : gameElapsed}
            direction={isComplete ? "frozen" : "down"}
            limit={state.timerDurationSeconds}
            lowWarningSeconds={8}
            onComplete={() => void action("endGame")}
            className="text-2xl font-bold text-game-contrast w-16 text-right"
          />
        </div>
      }
    >
      <div className="flex flex-col items-center justify-center h-full px-4 py-6 gap-4">
        {isComplete ? (
          <GameOver
            score={state.score}
            whacks={frozenWhacks ?? state.whacks}
            misses={frozenMisses ?? state.misses}
          />
        ) : (
          <>
            <div id="tutorial-mole-grid" className="mole-grid">
              {Array.from({ length: HOLE_COUNT }).map((_, i) => (
                <MoleHole
                  key={i}
                  hole={i}
                  mole={moleByHole.get(i)}
                  wasWhacked={whackedHoles.has(i)}
                  onWhack={handleWhack}
                  onMiss={handleMiss}
                  dirtHoleImg={dirtHoleImg}
                  moleImg={moleImg}
                  moleWhackedImg={moleWhackedImg}
                />
              ))}
            </div>

            <div
              id="tutorial-stats"
              className="flex items-center gap-4 text-sm text-game-text-muted"
            >
              <span>
                Streak: <strong className="text-game-warning">{state.streak}</strong>
              </span>
              <span>
                Missed: <strong className="text-game-error">{state.misses}</strong>
              </span>
            </div>
          </>
        )}
      </div>
    </GameShell>
  );
}

interface MoleHoleProps {
  hole: number;
  mole: ActiveMole | undefined;
  wasWhacked: boolean;
  onWhack: (hole: number, moleId: number) => void;
  onMiss: (moleId: number) => void;
  dirtHoleImg: string | undefined;
  moleImg: string | undefined;
  moleWhackedImg: string | undefined;
}

function MoleHole({
  hole,
  mole,
  wasWhacked,
  onWhack,
  onMiss,
  dirtHoleImg,
  moleImg,
  moleWhackedImg,
}: MoleHoleProps) {
  const moleId = mole?.id ?? null;

  const { isActive } = useTimedWindow({
    startAt: mole?.appearedAt ?? null,
    durationMs: mole?.durationMs ?? 1300,
    instanceId: mole?.id ?? 0,
    onExpire: () => {
      if (moleId != null) onMiss(moleId);
    },
  });

  const hasMole = isActive && mole != null;

  return (
    <button
      type="button"
      className="mole-hole"
      onClick={() => {
        if (!hasMole || !mole) return;
        onWhack(hole, mole.id);
      }}
      aria-label={hasMole ? "Mole! Tap to whack" : "Empty hole"}
    >
      {dirtHoleImg ? (
        <Image src={dirtHoleImg} className="absolute inset-0 w-full h-full" />
      ) : (
        <div className="mole-hole-bg">🕳️</div>
      )}
      <AnimatePresence>
        {(hasMole || wasWhacked) && (
          <motion.div
            key={wasWhacked ? `whacked-${hole}` : `alive-${hole}-${mole?.id}`}
            className="mole-sprite"
            initial={{ y: "60%", opacity: 0, scale: 0.5 }}
            animate={{ y: "0%", opacity: 1, scale: 1 }}
            exit={{ y: "60%", opacity: 0, scale: 0.5 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
          >
            {wasWhacked ? (
              moleWhackedImg ? (
                <Image src={moleWhackedImg} className="w-full h-full" />
              ) : (
                <span>💫</span>
              )
            ) : moleImg ? (
              <Image src={moleImg} className="w-full h-full" />
            ) : (
              <span>🐹</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  );
}

function GameOver({ score, whacks, misses }: { score: number; whacks: number; misses: number }) {
  const accuracy = whacks + misses > 0 ? Math.round((whacks / (whacks + misses)) * 100) : 0;

  return (
    <motion.div
      className="flex flex-col items-center gap-6 text-center"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
    >
      <div className="text-6xl">🎉</div>
      <div>
        <div className="text-5xl font-bold text-game-text tabular-nums">{score}</div>
        <div className="text-game-text-muted mt-1">points</div>
      </div>
      <div className="flex gap-8">
        <div className="text-center">
          <div className="text-2xl font-bold text-game-success">{whacks}</div>
          <div className="text-xs text-game-text-muted">whacked</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-game-error">{misses}</div>
          <div className="text-xs text-game-text-muted">missed</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-game-text">{accuracy}%</div>
          <div className="text-xs text-game-text-muted">accuracy</div>
        </div>
      </div>
    </motion.div>
  );
}
