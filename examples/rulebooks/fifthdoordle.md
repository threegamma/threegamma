# FifthDoorDle - a 2 Player Wordle-inspired game

## Overview

A 2-player word guessing game where one player (the Mastermind) sets a secret word and the other player (the Guesser) tries to guess it using colored letter clues.

## Setup

**Number of Players:** 2

**Role Selection:**

- At the start, Player 1 chooses whether they want to be the Guesser or the Mastermind
- Player 2 gets the opposite role

**Mastermind Setup:**

1. The Mastermind secretly chooses a word that is 4 to 8 letters long
2. The Mastermind decides how many guesses the Guesser gets (recommended: 4-10 guesses depending on word length)
3. The word should be a valid English word (no proper nouns, abbreviations, or offensive terms)
4. Letters can repeat in the secret word

## Gameplay

**Guesser's Turn:**

1. The Guesser types a word guess (must be the same length as the secret word)
2. After submitting, each letter is colored to provide clues:
   - **Green:** The letter is correct and in the correct position
   - **Yellow:** The letter is in the word but in the wrong position
   - **Gray:** The letter is not in the word at all
3. The Guesser continues making guesses until they either guess the word correctly or run out of guesses

**Repeated Letters:**

- If a letter appears multiple times in the guess, only as many instances as appear in the secret word will be colored green or yellow
- Extra instances of that letter will be colored gray
- Example: If the secret word is "APPLE" (2 P's) and the guess is "PUPPY" (3 P's), only 2 P's will be colored (green/yellow), and the third P will be gray

**Valid Guesses:**

- Must be the same length as the secret word (shown to the Guesser)
- Can include repeated letters
- Should be valid English words (though validation is simplified)

## Winning and Losing

**Guesser Wins:**

- The Guesser successfully guesses the secret word within the allowed number of attempts

**Mastermind Wins:**

- The Guesser fails to guess the secret word within the allowed number of attempts

**End of Game:**

- When the game ends, the secret word is revealed to both players
