# Survey Says

## Overview

**Survey Says** is a solo trivia-survey game where players guess popular answers to an AI-generated survey question. The question has six ranked answers. The objective is to identify all six top answers before losing all three lives.

The game is designed for **exactly 1 player**.

---

## Components

| Qty | Component              | Description                                                                                                                                                             |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | AI Question Generator  | A system that creates a survey question with six ranked answers. Each question has answers ranked #1–#6 with point values totaling exactly 100 points.                  |
| 1   | Answer Input Interface | The mechanism the player uses to submit textual answers.                                                                                                                |
| 3   | Life Counters          | Markers (digital) representing the player's remaining lives.                                                                                                            |
| 1   | Score Tracker          | Tracks points earned from correct guesses.                                                                                                                              |
| 1   | Timer                  | Tracks elapsed time from game start. Used for leaderboard ranking as a tiebreaker when players have the same score.                                                     |
| 1   | AI Judge               | An intelligent evaluation system that determines whether a player's answer is semantically equivalent to any of the six top answers, even when not an exact text match. |

---

## Setup

1. The AI Question Generator creates a survey question with six ranked answers and point values.
2. Reveal the survey question to the player.
3. Set the player's Life Counters to 3.
4. Hide all six ranked answers and their point values from the player.
5. The player's Score Tracker starts at 0.
6. Start the Timer at 0:00, counting up.

---

## Main Phase — Guessing Loop

Repeat the following sequence until a termination condition is met:

### Player Input

The player submits exactly one textual answer.

### Evaluate Answer

The submitted answer undergoes evaluation in the following order:

**Stage 1: Duplicate Check**
If the guess matches an already-revealed answer (case-insensitive string match after whitespace trimming), it is treated as incorrect and costs one life.

**Stage 2: Exact Match Check**
Compare the submitted answer (case-insensitive string match after whitespace trimming) to the six stored top answers that are not yet revealed.

**Stage 3: AI Judge Evaluation**
If no exact match is found, the AI Judge evaluates whether the player's answer is semantically equivalent to any unrevealed top answer. The AI Judge follows Family Feud rules:

- Synonyms and paraphrases count as matches
- Specific → category matches count (e.g., "poodle" matches "dog")
- Category → specific does NOT count (e.g., "dog" does NOT match "poodle")
- Related, broader, adjacent, or loosely associated answers do NOT count
- The guess must clearly refer to the same idea an average Family Feud judge would accept

**If the answer matches (exactly or semantically) one unrevealed top answer:**

- Reveal that answer's rank (1–6) and point value.
- Add the corresponding point value to the Score Tracker.

**If the answer does not match any unrevealed top answer (or is a duplicate):**

- Remove one Life Counter.
- Continue to the next guess.

### Check Termination Conditions

- **Win**: If all six top answers are revealed, the game ends in victory. Display a celebration banner.
- **Game Over**: If the player has 0 Life Counters remaining, the game ends. All remaining unrevealed answers are automatically revealed to show what the correct answers were.

---

## Winning Conditions

- **Win**: Reveal all six top answers before running out of lives.
- **Perfect Game**: If the player reveals all six answers without losing any lives (score = 100 points, lives = 3).
- **Game Over**: The player runs out of lives (0 lives remaining).

---

## Leaderboard

Games are ranked on the leaderboard by:

1. **Score** (primary) - Higher score ranks higher
2. **Time** (tiebreaker) - Lower elapsed time ranks higher when scores are equal

The timer records total elapsed time from game start to game end. Faster completions with the same score rank higher.

---

## Scoring

Point values are determined by the AI Question Generator when creating the question. The distribution follows these guidelines:

| Rank | Description           | Point Range    |
| ---- | --------------------- | -------------- |
| #1   | Most popular response | 30–40 points   |
| #2   | Second most popular   | 20–28 points   |
| #3   | Third most popular    | 12–18 points   |
| #4   | Fourth most popular   | 8–12 points    |
| #5   | Fifth most popular    | 4–8 points     |
| #6   | Sixth most popular    | 2–6 points     |
| —    | **Total**             | **100 points** |

**Scoring Rules:**

- Point values are assigned by the AI when generating the question, with all six values summing to exactly 100 points.
- Each correct answer yields its fixed corresponding point value exactly once. Duplicate guesses of the same answer are treated as incorrect guesses.
- No partial credit or rounding beyond whole integer values is permitted.
- No additional bonuses, multipliers, or penalties exist beyond life loss for missed answers.

---

## Deterministic Parameters

| Parameter                      | Value        |
| ------------------------------ | ------------ |
| Number of Lives                | 3            |
| Number of Answers per Question | 6            |
| Total Points Possible          | 100 points   |
| Source of Answers              | AI-generated |

---

## Edge Cases & Clarifications

- **Duplicate Guesses**: If a player guesses an already-revealed answer, it counts as an incorrect guess and costs one life. This check happens before exact match and AI Judge evaluation.
- **Whitespace & Case**: All submissions are trimmed of leading/trailing whitespace and compared case-insensitively during exact match evaluation.
- **Semantic Matching**: The AI Judge follows Family Feud rules:
  - Synonyms and paraphrases count as matches
  - Specific → category matches count (e.g., "poodle" matches "dog")
  - Category → specific does NOT count (e.g., "dog" does NOT match "poodle")
  - Related, broader, adjacent, or loosely associated answers do NOT count
  - The guess must clearly refer to the same idea an average Family Feud judge would accept
- **Game End**: When the game ends (win or game over), the timer stops. On game over, all remaining unrevealed answers are automatically revealed.
