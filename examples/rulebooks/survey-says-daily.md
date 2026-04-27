# Survey Says Daily

## Overview

**Survey Says Daily** is a solo daily challenge where players guess popular answers to survey questions. Each day features a single question with six ranked answers. Before playing today's question, players submit their prediction for tomorrow's question. The objective is to identify all six top answers before losing all lives.

The game is designed for **exactly 1 player**.

---

## Components

| Qty | Component              | Description                                                                                                                         |
| --- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Daily Question Feed    | A content management system that provides one survey question per calendar day with six ranked answers totaling exactly 100 points. |
| 1   | Answer Input Interface | The mechanism the player uses to submit textual answers.                                                                            |
| 3   | Life Counters          | Markers (digital hearts) representing the player's remaining lives for the current question.                                        |
| 1   | Score Tracker          | A visible counter showing the player's cumulative score for the current question.                                                   |
| 1   | Submission System      | Records the player's prediction for tomorrow's question before revealing today's question.                                          |
| 1   | AI Judge               | An intelligent evaluation system that determines whether a player's answer is semantically equivalent to any unrevealed top answer. |

---

## Setup

1. **Check for Today's and Tomorrow's Questions**: Load both questions from the database.
   - If either question is missing, display an error message.
   - If playing a historical date (not today), skip the tomorrow submission step.

2. **Tomorrow's Answer Submission** (only when playing today's question):
   - Display tomorrow's survey question.
   - Player submits one prediction for tomorrow's top answer.
   - Store the submission for future reference.

3. **Reveal Today's Question**:
   - Display today's survey question to the player.
   - Reset the Score Tracker to 0.
   - Set Life Counters to 3.
   - Hide all six ranked answers and their point values.

---

## Main Phase — Guessing Loop

Repeat the following sequence until a termination condition is met:

### Player Input

The player submits exactly one textual answer.

### Evaluate Answer

The AI Judge evaluates whether the player's answer is semantically equivalent to any unrevealed top answer. The AI considers meaning, context, and common synonyms.

**If the answer matches an unrevealed top answer:**

- Reveal that answer's rank (1–6) and point value.
- Add the corresponding point value to the Score Tracker.
- Continue to the next guess.

**If the answer does not match any unrevealed top answer:**

- Remove one Life Counter.
- Continue to the next guess.

**Processing Time:**
AI Judge evaluation adds approximately 1–3 seconds of processing time per guess.

### Check Termination Conditions

- **Success**: If all six top answers are revealed, the game ends in success.
- **Failure**: If the player has 0 Life Counters remaining, the game ends in failure. All remaining unrevealed answers are automatically revealed.

---

## End of Game

1. Display all six top answers with their point values.
2. Record the player's final score (0–100) for the leaderboard.
3. If the player revealed all 6 answers with a perfect score of 100, display "Perfect Score."
4. Show available previous dates for historical play.

---

## Winning Conditions

- **No permanent win state exists.** The objective is to maximize the daily score.
- **Daily performance** is measured by:
  - The number of top answers revealed (0–6).
  - The cumulative points earned (0–100).
- **Leaderboard**: Players compete for the highest score on each specific date.

---

## Scoring

| Rank | Description           | Point Value    |
| ---- | --------------------- | -------------- |
| #1   | Most popular response | 30-40 points   |
| #2   | Second most popular   | 20-28 points   |
| #3   | Third most popular    | 12-18 points   |
| #4   | Fourth most popular   | 8-12 points    |
| #5   | Fifth most popular    | 4-8 points     |
| #6   | Sixth most popular    | 2-6 points     |
| —    | **Total**             | **100 points** |

**Scoring Rules:**

- All six values sum to exactly 100 points.
- Each correct answer yields its fixed point value exactly once.
- Duplicate guesses of already-revealed answers are treated as incorrect guesses and cost one life.
- No partial credit or additional bonuses exist beyond the fixed point values.

---

## Deterministic Parameters

| Parameter                      | Value                                                                   |
| ------------------------------ | ----------------------------------------------------------------------- |
| Number of Lives per Question   | 3                                                                       |
| Number of Answers per Question | 6                                                                       |
| Total Points Possible          | 100 points                                                              |
| Questions Per Day              | 1                                                                       |
| Source of Answers              | Pre-populated via content management system                             |
| Tomorrow Submission            | Required before playing today's question (skipped for historical dates) |

---

## Edge Cases & Clarifications

- **Duplicate Guesses**: If a player guesses an already-revealed answer, it counts as an incorrect guess and costs one life.
- **Whitespace & Case**: All submissions are evaluated by the AI Judge for semantic similarity.
- **Semantic Matching**: The AI Judge evaluates meaning and context. Synonyms, related concepts, and semantically equivalent phrases may be accepted as correct even when the exact wording differs.
- **Historical Play**: Players can replay any past date's question. When playing historical dates, the tomorrow answer submission step is skipped.
- **One Attempt Per Date**: Each user may play each specific date only once. Completion is tracked regardless of score.
- **UTC Timing**: Daily cutover occurs at UTC midnight for all players globally.
