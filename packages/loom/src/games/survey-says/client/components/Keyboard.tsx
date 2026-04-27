import { AlphaSpaceKeyboard, useAction } from "@fifth-door/loom-client";
import type { SurveySaysAction } from "../../state";
import { useSurveySaysStore } from "../store";

export function SurveySaysKeyboard() {
  const action = useAction<SurveySaysAction>();
  const currentGuess = useSurveySaysStore((s) => s.currentGuess);
  const typeLetter = useSurveySaysStore((s) => s.typeLetter);
  const backspace = useSurveySaysStore((s) => s.backspace);
  const clearGuess = useSurveySaysStore((s) => s.clearGuess);
  const setSubmitting = useSurveySaysStore((s) => s.setSubmitting);
  const isSubmitting = useSurveySaysStore((s) => s.isSubmitting);
  const isComplete = useSurveySaysStore((s) => s.isComplete);

  const handleSubmit = async () => {
    const guess = currentGuess.trim();
    if (!guess || isSubmitting || isComplete) return;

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

  const canSubmit = !!currentGuess.trim() && !isSubmitting && !isComplete;

  return (
    <AlphaSpaceKeyboard
      value={currentGuess}
      onChange={handleChange}
      onSubmit={handleSubmit}
      disabled={isSubmitting || isComplete}
      isLoading={isSubmitting}
      canSubmit={canSubmit}
      showDisplay
      placeholder="Type your guess..."
    />
  );
}
