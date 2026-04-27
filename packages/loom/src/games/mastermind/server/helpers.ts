import type { GuessFeedback, PegColor } from "../state";

/** Score a guess: count exact position matches first, then color-only matches (each secret peg counted at most once). */
export function computeFeedback(guess: PegColor[], secret: PegColor[]): GuessFeedback {
  let exact = 0;
  const secretRemaining: (PegColor | null)[] = [...secret];
  const guessRemaining: (PegColor | null)[] = [...guess];

  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === secret[i]) {
      exact++;
      secretRemaining[i] = null;
      guessRemaining[i] = null;
    }
  }

  let colorMatch = 0;
  for (let i = 0; i < guessRemaining.length; i++) {
    if (guessRemaining[i] === null) continue;
    const idx = secretRemaining.indexOf(guessRemaining[i]);
    if (idx !== -1) {
      colorMatch++;
      secretRemaining[idx] = null;
    }
  }

  return { exact, colorMatch };
}
