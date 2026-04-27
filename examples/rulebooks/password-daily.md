# What's the Password? Daily

## Overview

What's the Password? Daily is a single-player daily puzzle game inspired by the Password game show. Each day has a unique password word. Players request AI-generated one-word clues to help them guess the password. Score is based on efficiency - fewer clues used means a better score.

## Players

- **1 Player** (single-player only)

## Setup

- Each day has a pre-configured password word (managed via CMS)
- The player begins with 0 clues revealed
- Player has unlimited attempts to guess the password
- Player must request at least one clue before guessing

## Gameplay

### Turn Structure

1. **Request a Clue**: Player clicks the "Get Clue" button
2. **Receive Clue**: The AI generates and reveals a new one-word clue about the password word (clues do not repeat)
3. **Attempt Guess**: Player may guess the password word at any time, or click the button to request another clue

### Clue Rules

- Each clue is exactly one word
- Clues are AI-generated contextual hints about the password word (may relate to meaning, usage, category, synonyms, or associations)
- No clue is repeated during a single day's puzzle
- Clues progress from easier/broader hints to more specific ones

### UI Controls

- **"Get Next Clue" Button**: Player clicks this button to request the next AI-generated clue
- **Guess Input**: Player enters their guess for the password word
- **Submit Guess Button**: Player submits their guess attempt

### Guessing

- Player may guess after receiving any number of clues (minimum 1)
- Player may guess as many times as needed until correct
- Player may request more clues at any time before guessing correctly

## Win/End Conditions

- **Victory**: Player successfully guesses the password word
- **Puzzle Complete**: After guessing correctly, the daily puzzle ends

## Scoring

- **Score = (Total Guesses × 1) + (Clues Used × 2)**
- Lower score is better (fewer clues and fewer guesses = more efficient solve)
- Each clue counts as 2 points
- Each guess (including the final correct guess) counts as 1 point
- Score is recorded for that day's puzzle
- Each new day provides a fresh puzzle and new scoring opportunity
- Leaderboard tracks best scores (lowest scores)

## Daily Challenge System

- Password words are managed by the game owner via CMS
- Each day has a unique password word
- Players can play previous days' puzzles
- Historical puzzles maintain their original passwords

## Content Management

Game owners can:

- Create/edit/delete daily password words
- Schedule passwords for future dates
- View player scores and completion statistics
- Ensure a steady stream of daily challenges

## Example Gameplay

- Password: BRIDGE
- Clue 1: "Crossing"
- Player guesses "ROAD" (incorrect)
- Clue 2: "Structure"
- Player guesses "BUILDING" (incorrect)
- Clue 3: "River"
- Player guesses "BRIDGE" (correct!)
- **Score: 9** (3 clues × 2 + 3 total guesses × 1)
