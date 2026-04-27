# Plague Poker

## Overview

A bluffing card game for 2-6 players where players pass unwanted diseases, trying not to collect too
many of one type. The first player to collect 4 of the same disease face-up in front of them or
run out of cards in their hand loses.

## Components

- 64 cards (8 diseases × 8 each)

## Gameplay

### Setup

- Shuffle the deck.
- In 2-player games: Remove 10 random cards from the deck before dealing.
- Deal all remaining cards evenly to players.
- Players hold cards in hand.
- Choose a random player to go first.

### Player Turn

- Pick a card from your hand, place it face down in front of another player, and claim what
  disease it is (e.g. "This is the plague").
- The player who receives the card must:
  - Accept: Guess if the claim is true or false (does the card match what the giver claimed?).
    If correct, the card goes face-up in front of the giver; if wrong, the card goes face-up in front
    of them.
  - Pass (not available in 2-player games): Peek at the card, then pass it face down to a different
    player (not the giver) with their own claim.
- Play continues until the card is accepted. A card can be passed multiple times, even back to
  previous players (who can pass it again to someone new).
- After a card is accepted, the player who received the face-up card starts the next turn.

### End of Game

A player loses immediately if they have 4 of the same disease face-up in front of them, or if they
run out of cards in their hand.
