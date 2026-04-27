# Wordsmith Arena

## Overview

Wordsmith Arena is a competitive word association game for 2-4 players where players build chains of connected words. An AI judge evaluates each word for validity and creativity, awarding points based on how clever the connections are. Players compete over up to 5 chains, with victory going to the first player to win 3 chains or the player with the most chain wins after all 5 chains complete.

## Components

This is a digital game with the following components:

- **AI Judge** - Evaluates all word connections and selects winners
- **Score Tracker** - Tracks tournament points and chain points for each player
- **Word Chain Display** - Shows the history of words played in the current chain
- **Word Input Field** - Text input where players type and submit their word each turn

## Gameplay

The game is played over 5 chains (rounds). Each chain consists of multiple turns where players submit words that connect to the current word.

### Setup

1. Each player starts with 0 tournament points and 0 chain points
2. Set the current chain number to 1
3. Begin the first chain

### Chain Structure

Each chain follows this sequence:

#### 1. Chain Start

1. The AI judge randomly selects a starting word
2. The starting word is displayed to all players
3. All players are marked as active (not eliminated) for this chain
4. Each player's chain points are reset to 0

#### 2. Turn Sequence (Repeats Until Chain Ends)

**Word Submission Phase:**

1. All active players simultaneously submit a word that connects to the current word
2. Connections can be based on: rhyme, meaning, etymology, cultural reference, pun, wordplay, antonym, thematic association, sound, or any other valid linguistic connection
3. Each player types their word into a text input field
4. Submitted words are hidden from other players until judging

**AI Judgment Phase:**

The AI judge evaluates all submitted words and performs the following:

1. **Validates each submission** - Checks if:
   - The word is real (recognized word or proper noun)
   - A valid connection exists to the current word
   - The word has not been used previously in this chain

2. **Rates valid submissions** - Assigns a creativity rating (1-5 stars):
   - 1 star: Obvious connection (synonym, simple association)
   - 2 stars: Clear connection (rhyme, opposite)
   - 3 stars: Clever connection (pun, wordplay, cultural reference)
   - 4 stars: Brilliant connection (etymology, unexpected but perfect)
   - 5 stars: Genius connection (multi-layered, deeply creative)

3. **Selects the winner** - The valid submission with the highest creativity rating wins the turn. If multiple submissions have the same highest rating, the AI selects one based on overall quality.

4. **Eliminates invalid submissions** - Players who submitted invalid words are eliminated from this chain

**Results Phase:**

1. The AI announces:
   - The winning word and which player submitted it
   - The creativity rating (1-5 stars)
   - The connection type (rhyme, pun, etymology, etc.)
   - Reasoning for why this word won
   - Which players (if any) were eliminated

2. The winning player receives points based on creativity rating:
   - 1 star = 1 point
   - 2 stars = 2 points
   - 3 stars = 4 points
   - 4 stars = 7 points
   - 5 stars = 10 points

3. The winning word becomes the new current word

4. Eliminated players keep all chain points earned before elimination

#### 3. Chain End Conditions

A chain ends when either:

- Only 1 active player remains, OR
- 10 words have been added to the chain (including the starting word)

When a chain ends:

1. The active player with the most chain points wins the chain
2. The chain winner receives 1 tournament point
3. If tied for most chain points, all tied players receive 1 tournament point
4. If no active players remain (all eliminated on the same turn), the player with the most chain points before elimination wins

### Important Rules

**Word Requirements:**

- Words must be real words or proper nouns
- Words must have a valid linguistic connection to the current word
- Words cannot be reused within the same chain
- Any language is acceptable if the word is recognizable
- If multiple players submit the same word in a turn, all duplicate submissions are eliminated (rewards originality)

**Elimination:**

- Eliminated players do not participate in the remainder of the current chain
- Eliminated players rejoin as active players when the next chain starts
- Eliminated players retain all chain points earned before elimination

**AI Judgment:**

- The AI judge's decisions are final
- The AI provides reasoning for all judgments
- All connections are evaluated based on linguistic merit

### Scoring

**Chain Points** (earned within a single chain):

- Based on creativity rating of winning word submissions
- Reset to 0 at the start of each chain
- Used to determine chain winner

**Tournament Points** (persistent across all chains):

- Earned by winning a chain
- Used to determine game winner

## Winning

The game ends when either:

- A player reaches 3 tournament points (that player wins immediately), OR
- 5 chains have been completed

If 5 chains complete without a player reaching 3 tournament points:

1. The player with the most tournament points wins
2. If tied for most tournament points, the player with the most total chain points (sum across all chains) wins
3. If still tied, all tied players share victory
