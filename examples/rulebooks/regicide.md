# Regicide

## Overview

A cooperative card game for 1-4 players where players overthrow corrupted royalty using standard
cards with special powers. Defeat all 12 enemies (Jacks, Queens, Kings) to win.

## Components

- Castle deck: All Jacks, Queens, and Kings (12 cards)
- Tavern deck: 2-10s + Aces (Animal Companions) + 2 Jesters (42 cards)

## Gameplay

### Setup

- Arrange Castle deck face down: Jacks → Queens → Kings.
- Shuffle the Tavern deck (2-10s + Aces + Jesters).
- Deal cards by player count: 1 player (8 cards), 2 players (7 cards each), 3 players (6 cards
  each), 4 players (5 cards each).
- Turn the first Castle card face up.

### Player Turn

Each turn consists of 4 steps:

**Step 1: Play card(s)**

Play a card from your hand. Attack value equals the card number.

**Step 2: Activate suit power**

- ♥ Heal: Shuffle the discard pile, count out cards equal to the attack value played, place them
  under the Tavern deck, then return the discard pile to the table.
- ♦ Draw cards: The current player draws a card. Other players follow clockwise drawing one card at
  a time until cards equal to the attack value have been drawn. Skip players at maximum hand size.
- ♣ Double damage: During Step 3, damage dealt by clubs counts for double (e.g. 8♣ deals 16
  damage).
- ♠ Shield: Reduce the enemy's attack value by the card's value. Shield effects are cumulative for
  all spades played against this enemy by any player.

**Step 3: Deal damage and check if defeated**

Deal damage equal to the attack value to the enemy. If total damage from all players equals or
exceeds the enemy's health, the enemy is defeated:

- Place the enemy in the discard pile. If damage exactly equals health, place it face down on top
  of the Tavern deck instead.
- Place all cards played against the enemy in the discard pile.
- Turn the next Castle card face up.
- The current player skips Step 4 and begins a new turn against the new enemy.

**Step 4: Suffer damage from the enemy**

If not defeated, the enemy attacks. The current player must discard cards with total value at least
equal to the enemy's attack value (reduced by spade shields). Aces count as 1 and Jesters as 0 when
discarded. If the player cannot discard enough cards, they die and all players lose immediately.

After suffering damage, the next player clockwise begins their turn.

#### Special Rules

**Combos**: Play multiple cards of the same number together (e.g. 2♠ + 2♥). Add all attack values
and activate all suit powers. Aces cannot be played as a combo or added to a combo.

**Animal Companions (Aces)**: When played with another card, add +1 attack power and activate the
Ace's suit power.

**Enemy Stats**:

- Jack: Attack 10, Health 20
- Queen: Attack 15, Health 30
- King: Attack 20, Health 40

**Yielding**: A player may skip Steps 1-3 and proceed directly to Step 4. However, a player cannot
yield if all other players have already yielded this turn.

**Immunity**: Enemies have immunity to their own suit. Suit powers do not activate when playing a
card matching the enemy's suit (e.g. ♦ power does not activate against Jack of Diamonds).

**Jesters**: May be played alone during Step 1. Attack value 0. Negates the current enemy's
immunity, allowing same-suit powers to activate. After playing a Jester, skip Steps 3 and 4. The
Jester player chooses who goes next.

**Deck Depletion**: If the Tavern deck is empty, players cannot draw cards.

### End of Game

Players win by defeating all Kings. Players lose if a player cannot discard enough cards to satisfy
damage or cannot play a card.
