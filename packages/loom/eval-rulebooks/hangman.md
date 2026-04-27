# Hangman

A solo word-guessing game where you reveal a hidden word one letter at a time.

## Players

1 player

## Components

| Qty | Component         | Description                              |
| --- | ----------------- | ---------------------------------------- |
| 1   | AI Word Generator | Selects a secret word and category hint  |
| 1   | Letter Input      | Player submits one letter at a time      |
| 6   | Life Markers      | Wrong guesses remaining before game over |
| 1   | Word Display      | Shows revealed letters and blanks        |
| 1   | Used Letters      | Tracks all guessed letters               |

## Setup

1. AI generates a secret word (5-10 letters, common English word)
2. AI provides a category hint (e.g., "Animal", "Food", "Country")
3. Display the word as blanks (one per letter): \_ \_ \_ \_ \_
4. Set lives to 6
5. Used letters list starts empty

## Objective

Guess all letters in the word before running out of lives.

## Turn Structure

Each turn:

1. Player submits a single letter (A-Z)
2. If letter was already guessed, prompt for different letter (no penalty)
3. If letter is in the word:
   - Reveal all instances of that letter
   - Add to used letters (shown in green)
4. If letter is not in the word:
   - Lose one life
   - Add to used letters (shown in red)
5. Check win/lose conditions

## Winning Conditions

- **Win**: All letters in the word are revealed
- **Lose**: Lives reach 0

When the game ends, always reveal the complete word.

## Display

Show at all times:

- Category hint
- Word with revealed letters and blanks
- Lives remaining (visual indicator)
- Used letters (correct in green, incorrect in red)

## Example Game

```
Category: Animal
Word: _ _ _ _ _ _ _
Lives: 6
Used: (none)

Player guesses: E
Word: E _ E _ _ _ _
Lives: 6
Used: E

Player guesses: A
Word: E _ E _ _ A _ _
Lives: 6
Used: E, A

Player guesses: T
Word: E _ E _ _ A _ T
Lives: 6
Used: E, A, T

Player guesses: X
Word: E _ E _ _ A _ T
Lives: 5 ❌
Used: E, A, T, X

... (continues until win or lose)

Player guesses: N
Word: E L E P H A N T ✓
You win! The word was ELEPHANT.
```

## Edge Cases

- Only accept single alphabetic characters (A-Z)
- Case insensitive (a = A)
- Repeated guesses of same letter: remind player, no penalty
- Word contains no repeated letters: each correct guess reveals one position
- Word contains repeated letters: one guess reveals all instances
