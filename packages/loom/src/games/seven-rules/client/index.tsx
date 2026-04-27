import {
  AlphaKeyboard,
  Button,
  cn,
  GameShell,
  Icon,
  Timer,
  useAction,
  useGameState,
} from "@fifth-door/loom-client";
import { checkThick as checkThickIcon } from "@fifth-door/loom-client/icons/streamline-plump";
import closeThickIcon from "@iconify-icons/mdi/close-thick";
import timerIcon from "@iconify-icons/mdi/timer";
import { motion } from "framer-motion";
import React from "react";
import { checkRequirement } from "../helpers";
import type { Requirement, SevenRulesAction, SevenRulesClientState } from "../state";
import { useStore } from "./store";

function RequirementCard({ req, livePass }: { req: Requirement; livePass: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-colors",
        livePass
          ? "bg-game-success/20 border-game-success"
          : "bg-game-error/10 border-game-error/50",
      )}
    >
      <div
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
          livePass ? "bg-game-success text-game-contrast" : "bg-game-error text-game-contrast",
        )}
      >
        <Icon icon={livePass ? checkThickIcon : closeThickIcon} className="text-sm" />
      </div>
      <span className="text-sm text-game-text flex-1">{req.description}</span>
    </div>
  );
}

function RequirementsList() {
  const requirements = useStore((s) => s.state.requirements);
  const currentGuess = useStore((s) => s.currentGuess);

  const liveResults = React.useMemo(
    () => requirements.map((req) => checkRequirement(currentGuess, req)),
    [requirements, currentGuess],
  );

  return (
    <div className="flex flex-col gap-2">
      {requirements.map((req, i) => (
        <RequirementCard key={i} req={req} livePass={liveResults[i]} />
      ))}
    </div>
  );
}

function BlinkingCursor() {
  const [visible, setVisible] = React.useState(true);

  React.useEffect(() => {
    const interval = setInterval(() => setVisible((v) => !v), 530);
    return () => clearInterval(interval);
  }, []);

  return (
    <span className="text-3xl font-bold text-game-primary" style={{ opacity: visible ? 1 : 0 }}>
      |
    </span>
  );
}

function CurrentGuessDisplay() {
  const currentGuess = useStore((s) => s.currentGuess);

  return (
    <div className="h-14 flex items-center justify-center">
      <div className="flex items-center">
        {currentGuess.split("").map((letter, i) => (
          <span key={`${i}-${letter}`} className="text-3xl font-bold text-game-text">
            {letter}
          </span>
        ))}
        <BlinkingCursor />
      </div>
    </div>
  );
}

function RevealWordDisplay() {
  const winningWord = useStore((s) => s.state.winningWord);
  const solved = useStore((s) => s.state.solved);

  if (!winningWord) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center py-4"
    >
      <div className="text-xs text-game-text-muted uppercase tracking-wide mb-2">
        {solved ? "You found it!" : "The answer was"}
      </div>
      <div className="flex">
        {winningWord.split("").map((letter, i) => (
          <motion.span
            key={i}
            className={cn("text-4xl font-bold", solved ? "text-game-success" : "text-game-text")}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
          >
            {letter}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
}

function GiveUpButton() {
  const action = useAction<SevenRulesAction>();

  return (
    <div className="mt-3 flex justify-center">
      <Button variant="ghost" size="sm" onClick={() => void action("give_up")}>
        Give up
      </Button>
    </div>
  );
}

function GameTimer() {
  const timerStartedAt = useStore((s) => s.state.timerStartedAt);
  const timerEndedAt = useStore((s) => s.state.timerEndedAt);
  const isComplete = useStore((s) => s.isComplete);

  const elapsed = React.useMemo(() => {
    if (!timerStartedAt) return 0;
    if (timerEndedAt) return Math.floor((timerEndedAt - timerStartedAt) / 1000);
    return Math.floor((Date.now() - timerStartedAt) / 1000);
  }, [timerStartedAt, timerEndedAt]);

  return (
    <span className="text-sm flex items-center gap-1">
      {isComplete && <Icon icon={timerIcon} className="text-sm" />}
      <Timer elapsed={elapsed} direction={timerEndedAt ? "frozen" : "up"} className="text-sm" />
    </span>
  );
}

function Keyboard() {
  const currentGuess = useStore((s) => s.currentGuess);
  const isSubmitting = useStore((s) => s.isSubmitting);
  const typeLetter = useStore((s) => s.typeLetter);
  const backspace = useStore((s) => s.backspace);
  const setSubmitting = useStore((s) => s.setSubmitting);
  const action = useAction<SevenRulesAction>();

  const handleSubmit = () => {
    if (currentGuess.length < 2) return;
    setSubmitting(true);
    void action("guess", currentGuess);
  };

  const handleChange = (value: string) => {
    if (value.length > currentGuess.length) {
      typeLetter(value[value.length - 1]);
    } else {
      backspace();
    }
  };

  const canSubmit = currentGuess.length >= 2 && !isSubmitting;

  return (
    <AlphaKeyboard
      value={currentGuess}
      onChange={handleChange}
      onSubmit={handleSubmit}
      maxLength={15}
      isLoading={isSubmitting}
      canSubmit={canSubmit}
    />
  );
}

function SevenRulesClient() {
  const { state, viewerId, isComplete } = useGameState<SevenRulesClientState>();
  const sync = useStore((s) => s.sync);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<GameTimer />} keyboardArea={!isComplete ? <Keyboard /> : undefined}>
      <div className="flex flex-col h-full p-4">
        {!isComplete && <CurrentGuessDisplay />}

        <RequirementsList />

        {!isComplete && <GiveUpButton />}

        {isComplete && <RevealWordDisplay />}
      </div>
    </GameShell>
  );
}

export default SevenRulesClient;
