import {
  AlphaSpaceKeyboard,
  GameShell,
  Icon,
  Image,
  LoadingOverlay,
  Timer,
  useAction,
  useAsset,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { checkThick as checkThickIcon } from "@fifth-door/loom-client/icons/streamline-plump";
import trophyIcon from "@iconify-icons/game-icons/trophy";
import closeThickIcon from "@iconify-icons/mdi/close-thick";
import headCogIcon from "@iconify-icons/mdi/head-cog";
import timerIcon from "@iconify-icons/mdi/timer";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { BelowDeckFeudAction, BelowDeckFeudClientState } from "../state";
import { useBelowDeckFeudStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-answers",
    hint: "These are your hidden survey answers — ranked from most popular to least. Guess what the crowd said!",
  },
  {
    id: "tutorial-strikes",
    hint: "Three wrong guesses and your round ends early — think before you type!",
  },
  {
    id: "tutorial-timer",
    hint: "You have 30 seconds per round. Uncover as many answers as you can before time runs out!",
  },
];

function HeaderContent({
  totalScore,
  timerStartedAt,
  timerDuration,
  roundComplete,
  strikes,
  maxStrikes,
  onTimeUp,
}: {
  totalScore: number;
  timerStartedAt: number | null;
  timerDuration: number;
  roundComplete: boolean;
  strikes: number;
  maxStrikes: number;
  onTimeUp: () => void;
}) {
  const elapsed = React.useMemo(
    () => (timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0),
    [timerStartedAt],
  );

  return (
    <div className="flex w-full items-center justify-between px-4 py-2 text-game-contrast">
      <div id="tutorial-timer" className="flex items-center gap-1.5">
        <Icon icon={timerIcon} className="text-lg" />
        {!roundComplete && timerStartedAt ? (
          <Timer
            elapsed={elapsed}
            direction="down"
            limit={timerDuration}
            onComplete={onTimeUp}
            lowWarningSeconds={10}
            className="text-lg font-bold tabular-nums"
          />
        ) : (
          <span className="text-lg font-bold tabular-nums">0:00</span>
        )}
      </div>

      <fieldset
        id="tutorial-strikes"
        className="flex items-center gap-1 border-0 p-0 m-0"
        aria-label={`${strikes} of ${maxStrikes} strikes`}
      >
        {Array.from({ length: maxStrikes }).map((_, i) => (
          <Icon
            key={i}
            icon={closeThickIcon}
            className={`text-lg ${i < strikes ? "text-game-error" : "text-game-contrast/40"}`}
          />
        ))}
      </fieldset>

      <div id="score" className="flex items-center gap-1.5">
        <Icon icon={trophyIcon} className="text-lg" />
        <span className="text-sm font-bold tabular-nums">{totalScore}</span>
      </div>
    </div>
  );
}

function AnswerTile({
  rank,
  text,
  points,
  revealed,
}: {
  rank: number;
  text: string;
  points: number;
  revealed: boolean;
}) {
  return (
    <li className="relative w-full min-h-12 perspective-500 list-none">
      <AnimatePresence mode="wait" initial={false}>
        {!revealed ? (
          <motion.div
            key="hidden"
            className="flex items-center justify-between px-3 py-2.5 min-h-12 bg-game-primary/90 rounded-lg border border-game-primary"
            initial={{ rotateX: 0 }}
            exit={{ rotateX: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ transformOrigin: "bottom center", backfaceVisibility: "hidden" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-game-contrast">{rank}</span>
              <span className="text-sm text-game-contrast/60">???</span>
            </div>
            <span className="text-sm font-semibold text-game-contrast/70 tabular-nums">
              {points} pts
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="revealed"
            className="flex items-center justify-between px-3 py-2.5 min-h-12 bg-game-warning rounded-lg"
            initial={{ rotateX: -90, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            transition={{ duration: 0.3, type: "spring", stiffness: 200, damping: 20 }}
            style={{ transformOrigin: "top center", backfaceVisibility: "hidden" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-game-accent">{rank}</span>
              <span className="font-semibold text-game-accent uppercase text-sm">{text}</span>
            </div>
            <span className="text-sm font-bold text-game-accent tabular-nums shrink-0">
              {points} pts
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function AnswerGrid({
  answers,
}: {
  answers: Array<{ rank: number; text: string; points: number; revealed: boolean }>;
}) {
  return (
    <ul
      id="tutorial-answers"
      className="flex flex-col gap-1.5 list-none p-0 m-0"
      aria-label="Survey answers"
    >
      {answers.map((answer) => (
        <AnswerTile
          key={answer.rank}
          rank={answer.rank}
          text={answer.text}
          points={answer.points}
          revealed={answer.revealed}
        />
      ))}
    </ul>
  );
}

function FeudKeyboard() {
  const action = useAction<BelowDeckFeudAction>();
  const currentGuess = useBelowDeckFeudStore((s) => s.currentGuess);
  const typeLetter = useBelowDeckFeudStore((s) => s.typeLetter);
  const backspace = useBelowDeckFeudStore((s) => s.backspace);
  const clearGuess = useBelowDeckFeudStore((s) => s.clearGuess);
  const setSubmitting = useBelowDeckFeudStore((s) => s.setSubmitting);
  const isSubmitting = useBelowDeckFeudStore((s) => s.isSubmitting);
  const isComplete = useBelowDeckFeudStore((s) => s.isComplete);
  const storeState = useBelowDeckFeudStore((s) => s.state);

  const handleSubmit = async () => {
    const guess = currentGuess.trim();
    if (!guess || isSubmitting || isComplete || storeState.roundComplete) return;

    setSubmitting(guess);
    clearGuess();
    await action("guess", guess);
  };

  const handleChange = (value: string) => {
    if (value.length > currentGuess.length) {
      typeLetter(value[value.length - 1]);
    } else {
      backspace();
    }
  };

  const canSubmit =
    !!currentGuess.trim() && !isSubmitting && !isComplete && !storeState.roundComplete;
  const disabled = isSubmitting || isComplete || storeState.roundComplete;

  return (
    <AlphaSpaceKeyboard
      value={currentGuess}
      onChange={handleChange}
      onSubmit={handleSubmit}
      disabled={disabled}
      isLoading={isSubmitting}
      canSubmit={canSubmit}
      showDisplay
      placeholder="Type your guess..."
    />
  );
}

function RoundInterstitial({
  roundScore,
  currentRound,
  totalRounds,
  onNextRound,
}: {
  roundScore: number;
  currentRound: number;
  totalRounds: number;
  onNextRound: () => void;
}) {
  const isLastRound = currentRound >= totalRounds;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center py-6 gap-4"
    >
      <div className="text-center">
        <h2 className="text-xl font-bold text-game-contrast">Round {currentRound} Complete!</h2>
        <p className="text-3xl font-bold text-game-warning mt-2">+{roundScore} pts</p>
      </div>

      {!isLastRound && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={onNextRound}
          className="px-8 py-3 bg-game-warning text-game-accent font-bold rounded-lg text-lg"
        >
          Next Round →
        </motion.button>
      )}
    </motion.div>
  );
}

function ContributionKeyboard() {
  const action = useAction<BelowDeckFeudAction>();
  const currentGuess = useBelowDeckFeudStore((s) => s.currentGuess);
  const typeLetter = useBelowDeckFeudStore((s) => s.typeLetter);
  const backspace = useBelowDeckFeudStore((s) => s.backspace);
  const clearGuess = useBelowDeckFeudStore((s) => s.clearGuess);
  const setSubmitting = useBelowDeckFeudStore((s) => s.setSubmitting);
  const isSubmitting = useBelowDeckFeudStore((s) => s.isSubmitting);
  const storeState = useBelowDeckFeudStore((s) => s.state);

  const handleSubmit = async () => {
    const answer = currentGuess.trim();
    if (!answer || isSubmitting || storeState.contributionSubmitted || storeState.hasContributed)
      return;

    setSubmitting(answer);
    clearGuess();
    await action("submitContribution", answer);
  };

  const handleChange = (value: string) => {
    if (value.length > currentGuess.length) {
      typeLetter(value[value.length - 1]);
    } else {
      backspace();
    }
  };

  const canSubmit =
    !!currentGuess.trim() &&
    !isSubmitting &&
    !storeState.contributionSubmitted &&
    !storeState.hasContributed;
  const disabled = isSubmitting || storeState.contributionSubmitted || storeState.hasContributed;

  return (
    <AlphaSpaceKeyboard
      value={currentGuess}
      onChange={handleChange}
      onSubmit={handleSubmit}
      disabled={disabled}
      isLoading={isSubmitting}
      canSubmit={canSubmit}
      showDisplay
      placeholder="Type your answer..."
    />
  );
}

function ContributionScreen({
  tomorrowQuestion,
  tomorrowDate,
  hasContributed,
  contributionSubmitted,
  totalScore,
  onFinish,
}: {
  tomorrowQuestion: string;
  tomorrowDate: string;
  hasContributed: boolean;
  contributionSubmitted: boolean;
  totalScore: number;
  onFinish: () => void;
}) {
  const formatDate = (dateStr: string) => {
    const date = new Date(`${dateStr}T12:00:00Z`);
    return date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  };

  const showInput = !hasContributed && !contributionSubmitted;

  return (
    <div className="flex flex-col h-full p-4 gap-4">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center py-4 bg-game-secondary/50 rounded-lg"
      >
        <p className="text-sm text-game-contrast/70">Your Final Score</p>
        <p className="text-4xl font-bold text-game-warning">{totalScore}</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex-1 flex flex-col gap-3"
      >
        <div className="text-center">
          <p className="text-xs text-game-contrast/60 uppercase tracking-wide mb-1">
            Help build tomorrow's puzzle
          </p>
          <p className="text-xs text-game-contrast/50">{formatDate(tomorrowDate)}</p>
        </div>

        <div className="bg-game-primary/80 rounded-lg p-4 text-center">
          <p className="text-lg font-semibold text-game-contrast leading-snug">
            {tomorrowQuestion}
          </p>
        </div>

        {showInput ? (
          <p className="text-sm text-game-contrast/70 text-center">
            What answer do you think other players would say? Your submission helps create
            tomorrow's survey board!
          </p>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-4"
          >
            <Icon icon={checkThickIcon} className="text-4xl text-game-success mx-auto mb-2" />
            <p className="text-game-contrast font-medium">
              {hasContributed ? "You've already contributed today!" : "Answer submitted!"}
            </p>
            <p className="text-sm text-game-contrast/70 mt-1">
              Check back tomorrow to see if your answer makes the board
            </p>
          </motion.div>
        )}
      </motion.div>

      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        whileTap={{ scale: 0.95 }}
        onClick={onFinish}
        className="w-full py-3 bg-game-warning text-game-accent font-bold rounded-lg text-lg"
      >
        {showInput ? "Skip & See Results" : "See Results"}
      </motion.button>
    </div>
  );
}

export function BelowDeckFeudClient() {
  const { state, viewerId, isComplete } = useGameState<BelowDeckFeudClientState>();
  const sync = useBelowDeckFeudStore((s) => s.sync);
  const isSubmitting = useBelowDeckFeudStore((s) => s.isSubmitting);
  const lastGuess = useBelowDeckFeudStore((s) => s.lastGuess);
  const storeState = useBelowDeckFeudStore((s) => s.state);

  const action = useAction<BelowDeckFeudAction>();
  const getAsset = useAsset();
  const backgroundUrl = getAsset("yacht-background");

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const handleTimeUp = async () => {
    if (!storeState.roundComplete && !isComplete) {
      await action("timeUp");
    }
  };

  const handleNextRound = async () => {
    await action("nextRound");
  };

  const handleFinishGame = async () => {
    await action("finishGame");
  };

  const showContributionScreen =
    storeState.gameComplete && storeState.tomorrowQuestion && !isComplete;
  const showRoundInterstitial = storeState.roundComplete && !storeState.gameComplete && !isComplete;

  const showContributionKeyboard =
    showContributionScreen && !storeState.hasContributed && !storeState.contributionSubmitted;
  const showGameKeyboard = !isComplete && !storeState.roundComplete && !storeState.gameComplete;

  return (
    <GameShell
      headerContent={
        !showContributionScreen ? (
          <HeaderContent
            totalScore={storeState.totalScore}
            timerStartedAt={storeState.timerStartedAt}
            timerDuration={storeState.timerDuration}
            roundComplete={storeState.roundComplete}
            strikes={storeState.strikes}
            maxStrikes={storeState.maxStrikes}
            onTimeUp={handleTimeUp}
          />
        ) : undefined
      }
      keyboardArea={
        showContributionKeyboard ? (
          <ContributionKeyboard />
        ) : showGameKeyboard ? (
          <FeudKeyboard />
        ) : undefined
      }
    >
      {backgroundUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <Image src={backgroundUrl} className="w-full h-full opacity-20 blur-sm" />
        </div>
      )}

      {showContributionScreen ? (
        <div className="relative z-10 h-full">
          <ContributionScreen
            tomorrowQuestion={storeState.tomorrowQuestion}
            tomorrowDate={storeState.tomorrowDate}
            hasContributed={storeState.hasContributed}
            contributionSubmitted={storeState.contributionSubmitted}
            totalScore={storeState.totalScore}
            onFinish={handleFinishGame}
          />
        </div>
      ) : (
        <div className="relative z-10 flex flex-col gap-3 p-4 h-full">
          <div className="text-center py-2">
            <h2 className="text-2xl font-bold text-game-contrast leading-snug">
              {storeState.question || "Loading question..."}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto">
            <AnswerGrid answers={storeState.answers} />
          </div>

          <AnimatePresence>
            {showRoundInterstitial && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-20 flex items-center justify-center bg-game-primary/90 backdrop-blur-sm"
              >
                <RoundInterstitial
                  roundScore={storeState.roundScore}
                  currentRound={storeState.currentRound}
                  totalRounds={storeState.totalRounds}
                  onNextRound={handleNextRound}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <LoadingOverlay
            visible={isSubmitting}
            icon={headCogIcon}
            message="Judging your answer..."
          >
            {lastGuess && (
              <span className="text-game-contrast/80 text-sm font-medium">"{lastGuess}"</span>
            )}
          </LoadingOverlay>
        </div>
      )}
    </GameShell>
  );
}

export default BelowDeckFeudClient;
