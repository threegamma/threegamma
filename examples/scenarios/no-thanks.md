# No Thanks Test Scenarios

# Basic Pass Action

Number of players: 3

<turn>

## Arrange

- Player 1 has 11 tokens in their supply.
- Player 2 has 11 tokens in their supply.
- Player 3 has 11 tokens in their supply.
- The active card is 15 with 0 tokens on it.
- The draw pile contains 23 cards.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- Player 1 has 10 tokens in their supply.
- The active card is 15 with 1 token on it.
- It is Player 2's turn.
- Invariant: Total tokens in game (player supplies + on cards) remains constant at 33.

</turn>

# Basic Take Action

Number of players: 3

<turn>

## Arrange

- Player 1 has 11 tokens in their supply and no cards in their tableau.
- The active card is 20 with 3 tokens on it.
- The draw pile contains 23 cards, with card 8 on top.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- Player 1 has 14 tokens in their supply (11 + 3).
- Player 1 has card 20 in their tableau.
- The active card is 8 with 0 tokens on it.
- The draw pile contains 22 cards.
- It is Player 2's turn.

</turn>

# Token Accumulation Through Multiple Passes

Number of players: 3

<turn>

## Arrange

- Player 1 has 11 tokens in their supply.
- Player 2 has 11 tokens in their supply.
- Player 3 has 11 tokens in their supply.
- The active card is 28 with 0 tokens on it.
- The draw pile contains 23 cards, with card 5 on top.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- Player 1 has 10 tokens in their supply.
- The active card is 28 with 1 token on it.
- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- Player 2 has 10 tokens in their supply.
- The active card is 28 with 2 tokens on it.
- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 takes the card.

## Assert

- Player 3 has 13 tokens in their supply (11 + 2).
- Player 3 has card 28 in their tableau.
- The active card is 5 with 0 tokens on it.
- The draw pile contains 22 cards.
- It is Player 1's turn.

</turn>

# Forced Take When Out of Tokens

Number of players: 3

<turn>

## Arrange

- Player 1 has 0 tokens in their supply and no cards in their tableau.
- The active card is 35 with 5 tokens on it.
- The draw pile contains 23 cards, with card 12 on top.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- Player 1 has 5 tokens in their supply.
- Player 1 has card 35 in their tableau.
- The active card is 12 with 0 tokens on it.
- It is Player 2's turn.

</turn>

# Three Card Sequential Run Scoring

Number of players: 3

<turn>

## Arrange

- Player 1 has 3 tokens in their supply and cards 13, 14, 15 in their tableau (forming a run).
- Player 2 has 5 tokens and cards 20, 22 in their tableau.
- Player 3 has 4 tokens and card 10 in their tableau.
- The active card is 7 with 2 tokens on it.
- The draw pile contains 1 card (card 18).
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- Player 1 has cards 7, 13, 14, 15 in their tableau.
- Player 1 has 5 tokens in their supply.
- The active card is 18 with 0 tokens on it.
- The draw pile contains 0 cards.
- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 takes the card.

## Assert

- The draw pile is empty and no active card remains.
- The round has ended.
- Player 1's score is 15 points (run 7, 13-14-15 counts as 13 only, minus 5 tokens = 7 + 13 - 5 = 15).
- Player 2's score is 37 points (20 + 22 + 18 - 5 = 55 - 5 = 50, wait: 20 + 22 - 5 = 37, plus 18 = 55 - 5 = 50... recalculating: 20 + 22 + 18 = 60, minus 5 tokens = 55).
- Player 3's score is 6 points (10 - 4 = 6).

</turn>

# Multiple Separate Runs Scoring

Number of players: 3

<turn>

## Arrange

- Player 1 has 2 tokens in their supply and cards 5, 6, 7, 20, 21 in their tableau.
- Player 2 has 8 tokens and card 30 in their tableau.
- The active card is 4 with 0 tokens on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The draw pile is empty and no active card remains.
- The round has ended.
- Player 1's score is 26 points (run 4-5-6-7 counts as 4, run 20-21 counts as 20, minus 2 tokens = 4 + 20 - 2 = 22).
- Player 2's score is 22 points (30 - 8 = 22).

</turn>

# Non-Sequential Cards with Gap

Number of players: 3

<turn>

## Arrange

- Player 1 has 1 token in their supply and cards 10, 12 in their tableau.
- Player 2 has 6 tokens and cards 15, 16, 17 in their tableau.
- The active card is 25 with 0 tokens on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The draw pile is empty and no active card remains.
- The round has ended.
- Player 1's score is 46 points (10 + 12 + 25 - 1 = 46).
- Player 2's score is 9 points (run 15-16-17 counts as 15, minus 6 tokens = 15 - 6 = 9).

</turn>

# Mixed Runs and Isolated Cards

Number of players: 3

<turn>

## Arrange

- Player 1 has 4 tokens in their supply and cards 8, 9, 25 in their tableau.
- Player 2 has 7 tokens and no cards in their tableau.
- The active card is 14 with 1 token on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The draw pile is empty and no active card remains.
- The round has ended.
- Player 1's score is 42 points (8 + 14 + 25 - 5).
- Player 2's score is -7 points (0 cards minus 7 tokens = -7).

</turn>

# Turn Order Progression Clockwise

Number of players: 4

<turn>

## Arrange

- Player 1, Player 2, Player 3, and Player 4 each have 11 tokens.
- The active card is 10 with 0 tokens on it.
- The draw pile contains 23 cards, with card 15 on top.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- The active card is 10 with 1 token on it.
- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 takes the card.

## Assert

- Player 2 has card 10 in their tableau.
- The active card is 15 with 0 tokens on it.
- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- The active card is 15 with 1 token on it.
- It is Player 4's turn.

</turn>

<turn>

## Act

Player 4 passes.

## Assert

- The active card is 15 with 2 tokens on it.
- It is Player 1's turn.

</turn>

# Token Distribution by Player Count

Number of players: 3

<turn>

## Arrange

- Game setup for 3 players is complete.
- Player 1 has 11 tokens.
- Player 2 has 11 tokens.
- Player 3 has 11 tokens.
- The active card is 20 with 0 tokens on it.
- The draw pile contains 24 cards.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- Player 1 has 10 tokens remaining in their supply.
- The active card is 20 with 1 token on it.

</turn>

# Token Distribution for Six Players

Number of players: 6

<turn>

## Arrange

- Game setup for 6 players is complete.
- Each player has 9 tokens.
- The active card is 12 with 0 tokens on it.
- The draw pile contains 24 cards.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- Player 1 has 8 tokens remaining in their supply.

</turn>

# Token Distribution for Seven Players

Number of players: 7

<turn>

## Arrange

- Game setup for 7 players is complete.
- Players 1-7 are in the game.
- Each player has 6 tokens.
- The active card is 30 with 0 tokens on it.
- The draw pile contains 24 cards.
- It is Player 1's turn.

## Act

Player 1 passes.

## Assert

- Player 1 has 6 tokens remaining in their supply.

</turn>

# Extended Run Formation

Number of players: 3

<turn>

## Arrange

- Player 1 has 3 tokens and cards 18, 19, 21, 22 in their tableau.
- Player 2 has 5 tokens and card 10 in their tableau.
- The active card is 20 with 2 tokens on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The round has ended.
- Player 1 has cards 18, 19, 20, 21, 22 in their tableau forming a single run.
- Player 1's score is 13 points (18 - 5).

</turn>

# Two Card Run Scoring

Number of players: 3

<turn>

## Arrange

- Player 1 has 2 tokens and cards 33, 34 in their tableau.
- Player 2 has 8 tokens and card 5 in their tableau.
- The active card is 11 with 0 tokens on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The round has ended.
- Player 1's score is 42 points (run 33-34 counts as 33, card 11 separate, minus 2 tokens = 33 + 11 - 2 = 42).
- Player 2's score is -3 points (5 - 8 = -3).

</turn>

# Single Card No Run

Number of players: 3

<turn>

## Arrange

- Player 1 has 6 tokens and card 17 in their tableau.
- Player 2 has 4 tokens and cards 8, 10, 12 in their tableau.
- The active card is 25 with 0 tokens on it.
- The draw pile contains 0 cards.
- It is Player 1's turn.

## Act

Player 1 takes the card.

## Assert

- The round has ended.
- Player 1's score is 36 points (17 + 25 - 6 = 36).
- Player 2's score is 26 points (8 + 10 + 12 - 4 = 26).

</turn>
