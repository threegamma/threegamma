import { GameShell, LoadingOverlay, useGameState, useTutorialHints } from "@fifth-door/loom-client";
import headCogIcon from "@iconify-icons/mdi/head-cog";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { SurveySaysClientState } from "../state";
import { AnswerGrid } from "./components/AnswerGrid";
import { HeaderContent } from "./components/HeaderContent";
import { SurveySaysKeyboard } from "./components/Keyboard";
import { useSurveySaysStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-answers",
    hint: "Guess popular survey answers to earn points. Higher-ranked answers score more!",
  },
  { id: "tutorial-lives", hint: "You have 3 lives. Wrong guesses cost a life." },
];

interface QuestionProps {
  text: string;
}

function Question({ text }: QuestionProps) {
  return (
    <div id="tutorial-question" className="text-center py-2">
      <h2 className="text-lg font-semibold text-game-text leading-snug">{text}</h2>
    </div>
  );
}

interface ResultBannerProps {
  text: string;
  variant?: "success" | "error";
}

function ResultBanner({ text, variant = "success" }: ResultBannerProps) {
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

export function SurveySaysClient() {
  const { state, viewerId, isComplete } = useGameState<SurveySaysClientState>();
  const sync = useSurveySaysStore((s) => s.sync);
  const isSubmitting = useSurveySaysStore((s) => s.isSubmitting);
  const lastGuess = useSurveySaysStore((s) => s.lastGuess);
  const storeState = useSurveySaysStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const showResultBanner = isComplete || storeState.roundComplete;
  const resultVariant = storeState.roundComplete ? "success" : "error";
  const resultText = storeState.isPerfectRound
    ? "PERFECT ROUND!"
    : storeState.roundComplete
      ? "Round Complete!"
      : "Game Over";

  return (
    <GameShell
      headerContent={
        <HeaderContent
          score={storeState.score}
          lives={storeState.lives}
          timerStartedAt={storeState.timerStartedAt}
        />
      }
      keyboardArea={!isComplete ? <SurveySaysKeyboard /> : undefined}
    >
      <div className="flex flex-col gap-4 py-4 h-full">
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

        <LoadingOverlay visible={isSubmitting} icon={headCogIcon} message="Judging your answer...">
          {lastGuess && (
            <span className="text-game-contrast/80 text-sm font-medium">"{lastGuess}"</span>
          )}
        </LoadingOverlay>
      </div>
    </GameShell>
  );
}

export default SurveySaysClient;
