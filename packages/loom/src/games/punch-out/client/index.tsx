import {
  GameShell,
  Image,
  Timer,
  useAction,
  useAsset,
  useGameState,
  useTimedWindow,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { ActiveBoxer, BoxerAction, BoxerClientState } from "../state";

export default function BoxerClient() {
  const { state, isComplete } = useGameState<BoxerClientState>();
  const action = useAction<BoxerAction>();
  const getAsset = useAsset();

  const boxerImg = getAsset("boxer");
  const boxerHitImg = getAsset("boxer-hit");
  const ringImg = getAsset("boxing-ring");

  React.useEffect(() => {
    console.log("[PunchOut] Asset values:", {
      boxer: boxerImg ? `${boxerImg.substring(0, 80)}...` : undefined,
      boxerHit: boxerHitImg ? `${boxerHitImg.substring(0, 80)}...` : undefined,
      boxingRing: ringImg ? `${ringImg.substring(0, 80)}...` : undefined,
    });
  }, [boxerImg, boxerHitImg, ringImg]);

  const [wasHit, setWasHit] = React.useState<number | null>(null);
  const [frozenHits, setFrozenHits] = React.useState<number | null>(null);
  const [_frozenMisses, setFrozenMisses] = React.useState<number | null>(null);
  const [isShaking, setIsShaking] = React.useState(false);
  const [isFlashing, setIsFlashing] = React.useState(false);

  React.useEffect(() => {
    if (isComplete && frozenHits === null && state) {
      setFrozenHits(state.hits);
      setFrozenMisses(state.misses);
    }
  }, [isComplete, frozenHits, state]);

  const handlePunch = React.useCallback(
    (boxerId: number) => {
      if (isComplete) return;
      setWasHit(boxerId);
      setIsShaking(true);
      setIsFlashing(true);
      setTimeout(() => setWasHit(null), 300);
      setTimeout(() => setIsShaking(false), 300);
      setTimeout(() => setIsFlashing(false), 150);
      void action("punch", { boxerId });
    },
    [isComplete, action],
  );

  const handleMiss = React.useCallback(
    (boxerId: number) => {
      void action("boxer_escaped", { boxerId });
    },
    [action],
  );

  const handleBackgroundClick = React.useCallback(() => {
    if (isComplete) return;
    void action("miss_punch");
  }, [isComplete, action]);

  if (!state) return null;

  const gameElapsed = state.gameStartedAt
    ? Math.max(0, Math.floor((Date.now() - state.gameStartedAt) / 1000))
    : 0;

  const streakLabel =
    state.streak >= 10 ? "x3" : state.streak >= 5 ? "x2" : state.streak >= 3 ? "x1.5" : null;

  return (
    <GameShell
      headerContent={
        <div className="flex items-center justify-between px-4 py-1 w-full">
          <div
            id="score"
            className="text-2xl font-bold text-game-contrast tabular-nums w-20 text-left"
          >
            {state.score}
            {streakLabel && (
              <span className="ml-1 text-sm font-normal opacity-80">{streakLabel}</span>
            )}
          </div>
          <div className="text-lg font-semibold text-game-contrast tabular-nums">
            🥊 {frozenHits ?? state.hits}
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
      <motion.div
        className="relative w-full h-full overflow-hidden boxing-glove-cursor"
        aria-label="Boxing ring"
        animate={
          isShaking
            ? {
                x: [0, -8, 8, -6, 6, -4, 4, 0],
                y: [0, 4, -4, 3, -3, 2, -2, 0],
              }
            : { x: 0, y: 0 }
        }
        transition={{ duration: 0.3 }}
      >
        {/* Flash overlay */}
        <AnimatePresence>
          {isFlashing && (
            <motion.div
              className="absolute inset-0 bg-game-surface z-50 pointer-events-none"
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            />
          )}
        </AnimatePresence>
        {/* Background */}
        {ringImg ? (
          <Image src={ringImg} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-game-secondary" />
        )}

        {/* Clickable area for misses */}
        <button
          type="button"
          className="absolute inset-0 w-full h-full"
          onClick={handleBackgroundClick}
          aria-label="Boxing ring - tap to punch"
        />

        {/* Boxer */}
        {!isComplete && (
          <BoxerTarget
            boxer={state.boxer}
            wasHit={wasHit}
            onPunch={handlePunch}
            onMiss={handleMiss}
            boxerImg={boxerImg}
            boxerHitImg={boxerHitImg}
          />
        )}

        {/* Stats overlay */}
        {!isComplete && (
          <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-6 text-sm pointer-events-none">
            <div className="bg-game-text/50 text-game-text-on-primary px-3 py-1 rounded-full">
              Streak: <strong className="text-game-warning">{state.streak}</strong>
            </div>
            <div className="bg-game-text/50 text-game-text-on-primary px-3 py-1 rounded-full">
              Missed: <strong className="text-game-error">{state.misses}</strong>
            </div>
          </div>
        )}
      </motion.div>
    </GameShell>
  );
}

interface BoxerTargetProps {
  boxer: ActiveBoxer | null;
  wasHit: number | null;
  onPunch: (boxerId: number) => void;
  onMiss: (boxerId: number) => void;
  boxerImg: string | undefined;
  boxerHitImg: string | undefined;
}

function BoxerTarget({ boxer, wasHit, onPunch, onMiss, boxerImg, boxerHitImg }: BoxerTargetProps) {
  const boxerId = boxer?.id ?? null;

  const { isActive } = useTimedWindow({
    startAt: boxer?.appearedAt ?? null,
    durationMs: boxer?.durationMs ?? 1500,
    instanceId: boxer?.id ?? 0,
    onExpire: () => {
      if (boxerId != null) onMiss(boxerId);
    },
  });

  const showBoxer = isActive && boxer != null;
  const showHit = wasHit === boxer?.id;

  if (!showBoxer && !showHit) return null;

  return (
    <AnimatePresence>
      {(showBoxer || showHit) && boxer && (
        <motion.button
          key={`boxer-${boxer.id}`}
          type="button"
          className="absolute w-16 h-16 -translate-x-1/2 -translate-y-1/2 z-10"
          style={{
            left: `${boxer.x}%`,
            top: `${boxer.y}%`,
          }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          onClick={(e) => {
            e.stopPropagation();
            if (!showHit) onPunch(boxer.id);
          }}
          aria-label="Boxer - tap to punch!"
        >
          {showHit ? (
            <div className="relative w-full h-full">
              {boxerHitImg ? (
                <Image src={boxerHitImg} className="w-full h-full" />
              ) : (
                <span className="text-5xl">💫</span>
              )}
              {/* Boxing glove punch effect */}
              <motion.div
                className="absolute -bottom-2 -right-2 text-4xl"
                initial={{ scale: 0, rotate: -45, x: 20, y: 20 }}
                animate={{ scale: 1.2, rotate: 0, x: 0, y: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 15 }}
              >
                🥊
              </motion.div>
            </div>
          ) : boxerImg ? (
            <Image src={boxerImg} className="w-full h-full" />
          ) : (
            <span className="text-5xl">🥊</span>
          )}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
