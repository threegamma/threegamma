# Survey Says

## Overview

**Survey Says** is a solo trivia-survey game where players guess popular answers to AI-generated survey questions. Each round presents a new question with six ranked answers. The objective is to identify all six top answers before losing all lives, with the ability to continue playing multiple rounds.

The game is designed for **exactly 1 player**.

---

## Components

| Qty | Component              | Description                                                                                                                                                             |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | AI Question Generator  | A system that creates fresh survey questions with six ranked answers on demand. Each question has answers ranked #1–#6 with point values totaling exactly 100 points.   |
| 1   | Answer Input Interface | The mechanism the player uses to submit textual answers.                                                                                                                |
| 3   | Life Counters          | Markers (digital) representing the player's remaining lives for the current round. Lives reset to 3 at the start of each new round.                                     |
| 1   | Score Tracker          | Score persists across rounds and does not reset.                                                                                                                        |
| 1   | AI Judge               | An intelligent evaluation system that determines whether a player's answer is semantically equivalent to any of the six top answers, even when not an exact text match. |

---

## Setup

1. The AI Question Generator creates a new survey question with six ranked answers and point values.
2. Reveal the round's survey question to the player.
3. Set the player's Life Counters to 3 for the current round.
4. Hide all six ranked answers and their point values from the player.
5. The player's Score Tracker shows their cumulative score across all rounds (starts at 0 for a new game session).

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
- Add to the Score Tracker the corresponding integer point value.
- Add to the round score (used to determine if skip option is available).

**If the answer does not match any unrevealed top answer (or is a duplicate):**

- Remove one Life Counter.
- Continue to the next guess.

### Skip to Next Round Option

Once the player has revealed 50 points worth of answers in the current round, a "Skip to Next Round" button becomes available. The player may choose to:

- **Continue guessing** to reveal additional answers and increase their score, or
- **Skip to Next Round** to start a fresh round with a new AI-generated question.

If the player chooses to skip:

1. The current round ends.
2. A new round begins immediately with a fresh AI-generated survey question.
3. Life Counters reset to 3.
4. Round score resets to 0 (cumulative score persists).
5. All six answers for the new question are hidden.

### Check Termination Conditions

- **Round Success**: If all six top answers are revealed, the round immediately ends in success. The player can then choose to:
  - **Next Round**: Start a new round with a fresh AI-generated question (lives reset to 3, round score resets to 0, cumulative score persists).
  - **End Game**: Finish playing and see final results.
- **Round Failure**: If the player has 0 Life Counters remaining, the round immediately ends in failure. All remaining unrevealed answers are automatically revealed to show what the correct answers were, and the game ends.

---

## Winning Conditions

- **Round Win**: Reveal all six top answers in a round. The player can then continue to the next round or end the game.
- **Perfect Round**: If the player's score for a completed round equals 100, the round is marked as "Perfect Round."
- **Game End**: The game ends when:
  - The player runs out of lives (0 lives remaining), or
  - The player chooses to end the game after completing a round.
- **Objective**: Maximize cumulative score across all rounds played in the session.

---

## Scoring

Point values are determined by the AI Question Generator when creating each question. The distribution follows these guidelines:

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

- Point values are assigned by the AI when generating each question, with all six values summing to exactly 100 points.
- Each correct answer yields its fixed corresponding point value exactly once. Duplicate guesses of the same answer are treated as incorrect guesses.
- Score accumulates across rounds and does not reset between rounds.
- Round score (points earned in the current round) is tracked separately and resets to 0 at the start of each new round.
- No partial credit or rounding beyond whole integer values is permitted.
- No additional bonuses, multipliers, or penalties exist beyond life loss for missed answers.

---

## Deterministic Parameters

| Parameter                       | Value                                                   |
| ------------------------------- | ------------------------------------------------------- |
| Number of Lives per Round       | 3 (resets to 3 at the start of each round)              |
| Number of Answers per Question  | 6                                                       |
| Total Points Possible per Round | 100 points                                              |
| Rounds Per Session              | Unlimited (player can continue or end after each round) |
| Source of Answers               | AI-generated for each round                             |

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
- **Skip to Next Round**: The skip option only becomes available after revealing 50 points worth of answers in the current round. When a new round begins, the round score resets to 0—you must reveal 50 points in that specific round to unlock the skip option again. Using this option starts a new round with a fresh AI-generated question. Lives reset to 3, but cumulative score persists.
- **Round Completion**: After revealing all 6 answers in a round, the player can choose to continue to the next round or end the game. Lives reset to 3 for the next round, round score resets to 0, but cumulative score persists.
- **Game End**: The game ends when the player runs out of lives (0 lives remaining) or chooses to end the game after completing a round. When the game ends due to running out of lives, all remaining unrevealed answers are automatically revealed.
