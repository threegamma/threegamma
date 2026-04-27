import type { EvaluatedGuess, EvaluatedLetter, LetterStatus } from "./state";

/**
 * Evaluate a guess against the secret word.
 */
export function evaluateGuess(guess: string, secretWord: string): EvaluatedGuess {
  const letters: EvaluatedLetter[] = [];
  const secretChars = secretWord.split("");
  const guessChars = guess.split("");

  const matched = new Array(secretWord.length).fill(false);

  for (let i = 0; i < guessChars.length; i++) {
    if (guessChars[i] === secretChars[i]) {
      letters.push({ char: guessChars[i], status: "correct" });
      matched[i] = true;
    } else {
      letters.push({ char: guessChars[i], status: "absent" });
    }
  }

  for (let i = 0; i < guessChars.length; i++) {
    if (letters[i].status === "correct") continue;

    for (let j = 0; j < secretChars.length; j++) {
      if (!matched[j] && guessChars[i] === secretChars[j]) {
        letters[i] = { char: guessChars[i], status: "present" };
        matched[j] = true;
        break;
      }
    }
  }

  return { letters };
}

/**
 * Check if a guess is exactly correct.
 */
export function isCorrectGuess(guess: string, secretWord: string): boolean {
  return guess.toUpperCase() === secretWord.toUpperCase();
}

const STATUS_PRIORITY: Record<LetterStatus, number> = {
  correct: 3,
  present: 2,
  absent: 1,
};

/**
 * Build keyboard letter states from all guesses.
 * Each letter shows its best known status (correct > present > absent).
 */
export function getKeyboardStates(guesses: EvaluatedGuess[]): Record<string, { color: string }> {
  const letterBest = new Map<string, LetterStatus>();

  for (const guess of guesses) {
    for (const { char, status } of guess.letters) {
      const current = letterBest.get(char);
      if (!current || STATUS_PRIORITY[status] > STATUS_PRIORITY[current]) {
        letterBest.set(char, status);
      }
    }
  }

  const states: Record<string, { color: string }> = {};
  for (const [char, status] of letterBest) {
    let color: string;
    switch (status) {
      case "correct":
        color = "var(--game-success)";
        break;
      case "present":
        color = "var(--game-warning)";
        break;
      case "absent":
        color = "var(--game-disabled)";
        break;
    }
    states[char] = { color };
  }

  return states;
}
