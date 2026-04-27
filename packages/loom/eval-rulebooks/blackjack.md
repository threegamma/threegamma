# Blackjack

A solo card game where you try to get as close to 21 as possible without going over.

## Players

1 player vs the dealer (automated)

## Components

- Standard 52-card deck
- Player hand (visible)
- Dealer hand (one card hidden until end)

## Card Values

| Card    | Value                                 |
| ------- | ------------------------------------- |
| 2-10    | Face value                            |
| J, Q, K | 10                                    |
| Ace     | 1 or 11 (whichever benefits the hand) |

## Setup

1. Shuffle the deck
2. Deal 2 cards to the player (both visible)
3. Deal 2 cards to the dealer (one face-up, one face-down)
4. Calculate and display the player's hand value

## Objective

Get a hand value closer to 21 than the dealer without exceeding 21.

## Turn Structure

### Player's Turn

The player repeatedly chooses one action until they stand or bust:

1. **Hit** - Draw one card, add to hand
2. **Stand** - Keep current hand, end turn

If the player's hand exceeds 21, they **bust** and lose immediately.

### Dealer's Turn

After the player stands, the dealer reveals their hidden card and plays automatically:

1. Dealer must hit if hand value is 16 or less
2. Dealer must stand if hand value is 17 or more
3. If dealer busts (exceeds 21), player wins

## Winning Conditions

After both turns complete:

| Outcome         | Result      |
| --------------- | ----------- |
| Player busts    | Dealer wins |
| Dealer busts    | Player wins |
| Player > Dealer | Player wins |
| Dealer > Player | Dealer wins |
| Tie             | Push (draw) |

## Blackjack (Natural 21)

If the initial 2 cards equal exactly 21 (Ace + 10-value card), that's a **Blackjack**:

- Player Blackjack beats dealer's non-Blackjack 21
- If both have Blackjack, it's a push

## Ace Handling

Aces are worth 11 unless that would cause a bust, then they're worth 1.

Example: Ace + 7 = 18, but Ace + 7 + 8 = 16 (Ace becomes 1)

## Example Game

```
Setup:
  Player: 7♥, 9♠ (16)
  Dealer: K♦, [hidden]

Player hits:
  Player: 7♥, 9♠, 4♣ (20)

Player stands.

Dealer reveals:
  Dealer: K♦, 6♠ (16)

Dealer hits (must hit on 16):
  Dealer: K♦, 6♠, 8♥ (24) - BUST

Player wins!
```
