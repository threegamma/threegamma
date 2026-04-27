import { AlphaSpaceKeyboard, useAction } from "@fifth-door/loom-client";
import type { RedditSaysAction } from "../../state";
import { useRedditSaysStore } from "../store";

interface RedditSaysKeyboardProps {
  inputId: RedditSaysAction["name"];
  placeholder: string;
}

export function RedditSaysKeyboard({ inputId, placeholder }: RedditSaysKeyboardProps) {
  const action = useAction<RedditSaysAction>();
  const currentGuess = useRedditSaysStore((s) => s.currentGuess);
  const typeLetter = useRedditSaysStore((s) => s.typeLetter);
  const backspace = useRedditSaysStore((s) => s.backspace);
  const clearGuess = useRedditSaysStore((s) => s.clearGuess);
  const setSubmitting = useRedditSaysStore((s) => s.setSubmitting);
  const isSubmitting = useRedditSaysStore((s) => s.isSubmitting);
  const isComplete = useRedditSaysStore((s) => s.isComplete);

  const handleSubmit = async () => {
    const value = currentGuess.trim();
    if (!value || isSubmitting || isComplete) return;

    setSubmitting(value);
    clearGuess();
    await action(inputId, value);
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
      placeholder={placeholder}
    />
  );
}
