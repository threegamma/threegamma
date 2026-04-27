import { GameShell, LoadingOverlay, useGameState, useTutorialHints } from "@fifth-door/loom-client";
import magnifyIcon from "@iconify-icons/mdi/magnify";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { RedditSaysClientState } from "../state";
import { AnswerGrid } from "./components/AnswerGrid";
import { HeaderContent } from "./components/HeaderContent";
import { RedditSaysKeyboard } from "./components/Keyboard";
import { useRedditSaysStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-question", hint: "Read the survey question and guess popular answers." },
  {
    id: "tutorial-answers",
    hint: "Reveal answers to earn points. Higher-ranked answers score more!",
  },
  { id: "tutorial-lives", hint: "You have 3 lives. Wrong guesses cost a life." },
];

function TomorrowQuestion({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <h3 className="text-sm font-medium text-game-text-muted uppercase tracking-wide">
        Tomorrow's Question
      </h3>
      <h2 className="text-lg font-semibold text-game-text leading-snug text-center px-4">
        {text || "Loading..."}
      </h2>
    </div>
  );
}

function Question({ text }: { text: string }) {
  return (
    <div id="tutorial-question" className="text-center py-2">
      <h2 className="text-lg font-semibold text-game-text leading-snug">{text}</h2>
    </div>
  );
}

function ResultBanner({
  text,
  variant = "success",
}: {
  text: string;
  variant?: "success" | "error";
}) {
  const bgColor = variant === "success" ? "bg-game-success" : "bg-game-error";

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={`${bgColor} text-game-contrast text-center py-3 px-4 rounded-lg font-bold text-xl shadow-lg`}
    >
      {text}
    </motion.div>
  );
}

export function RedditSaysClient() {
  const { state, viewerId, isComplete } = useGameState<RedditSaysClientState>();
  const sync = useRedditSaysStore((s) => s.sync);
  const isSubmitting = useRedditSaysStore((s) => s.isSubmitting);
  const lastGuess = useRedditSaysStore((s) => s.lastGuess);
  const storeState = useRedditSaysStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const isGuessing = storeState.phase === "guessing";

  const showResultBanner = isGuessing && (isComplete || storeState.roundComplete);
  const resultVariant = storeState.roundComplete ? "success" : "error";
  const resultText = storeState.isPerfectRound
    ? "PERFECT ROUND!"
    : storeState.roundComplete
      ? "Round Complete!"
      : "Game Over";

  const keyboardArea = (() => {
    if (isComplete) return undefined;
    if (!isGuessing) {
      if (storeState.hasSubmittedTomorrow || !storeState.tomorrowQuestion) return undefined;
      return <RedditSaysKeyboard inputId="tomorrow_answer" placeholder="Enter your answer..." />;
    }
    return <RedditSaysKeyboard inputId="guess" placeholder="Type your guess..." />;
  })();

  return (
    <GameShell
      headerContent={
        isGuessing ? (
          <HeaderContent
            score={storeState.score}
            lives={storeState.lives}
            timerStartedAt={storeState.timerStartedAt}
          />
        ) : undefined
      }
      keyboardArea={keyboardArea}
    >
      <div className="flex flex-col gap-4 py-4 h-full">
        {!isGuessing ? (
          <TomorrowQuestion text={storeState.tomorrowQuestion} />
        ) : (
          <>
            <Question text={storeState.question} />
            <div id="tutorial-answers">
              <AnswerGrid answers={storeState.answers} />
            </div>

            <AnimatePresence>
              {showResultBanner && (
                <div className="mt-4">
                  <ResultBanner text={resultText} variant={resultVariant} />
                </div>
              )}
            </AnimatePresence>

            <LoadingOverlay
              visible={isSubmitting}
              icon={magnifyIcon}
              message="Judging your answer..."
            >
              {lastGuess && (
                <span className="text-game-contrast/80 text-sm font-medium">"{lastGuess}"</span>
              )}
            </LoadingOverlay>
          </>
        )}
      </div>
    </GameShell>
  );
}

export default RedditSaysClient;
