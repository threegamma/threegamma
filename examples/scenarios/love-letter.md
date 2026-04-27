# Basic Turn Flow

Number of players: 2

<turn>

## Arrange

- Player 1 has Guard (1) in hand.
- Player 2 has Priest (2) in hand.
- The deck has 13 cards remaining (top card is Baron (3)).
- It is Player 1's turn.
- No cards have been discarded yet.

## Act

Player 1 draws a card from the deck.

## Assert

- Player 1 has 2 cards in hand: Guard (1) and Baron (3).
- The deck has 12 cards remaining.
- It is still Player 1's turn.

</turn>

<turn>

## Act

Player 1 plays Guard (1) and targets Player 2, guessing Priest (2).

## Assert

- Guard (1) is face up in Player 1's discard pile.
- Player 2 is eliminated from the round.
- Player 1 has 1 card in hand: Baron (3).
- The round ends because only one player remains.
- Player 1 wins the round and receives 1 token of affection.

</turn>

# Guard Incorrect Guess

Number of players: 2

<turn>

## Arrange

- Player 1 has Guard (1) and Baron (3) in hand.
- Player 2 has Priest (2) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Guard (1) and targets Player 2, guessing King (6).

## Assert

- Guard (1) is face up in Player 1's discard pile.
- Player 2 is not eliminated and still has Priest (2) in hand.
- Player 1 has 1 card in hand: Baron (3).
- It is now Player 2's turn.

</turn>

# Priest View Card

Number of players: 2

<turn>

## Arrange

- Player 1 has Priest (2) and King (6) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Priest (2) and targets Player 2.

## Assert

- Priest (2) is face up in Player 1's discard pile.
- Player 1 learns that Player 2 has Baron (3) in hand.
- Player 1 has 1 card in hand: King (6).
- Player 2 still has Baron (3) in hand.
- It is now Player 2's turn.

</turn>

# Baron Eliminates Lower Value

Number of players: 2

<turn>

## Arrange

- Player 1 has Baron (3) and King (6) in hand.
- Player 2 has Priest (2) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Baron (3) and targets Player 2.

## Assert

- Baron (3) is face up in Player 1's discard pile.
- Player 2 is eliminated because Priest (2) < King (6).
- Player 1 has 1 card in hand: King (6).
- The round ends because only one player remains.
- Player 1 wins the round and receives 1 token of affection.

</turn>

# Baron Equal Values

Number of players: 2

<turn>

## Arrange

- Player 1 has Baron (3) and Prince (5) in hand.
- Player 2 has Prince (5) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Baron (3) and targets Player 2.

## Assert

- Baron (3) is face up in Player 1's discard pile.
- Neither player is eliminated because both have Prince (5).
- Player 1 has 1 card in hand: Prince (5).
- Player 2 still has Prince (5) in hand.
- It is now Player 2's turn.

</turn>

# Handmaid Protection

Number of players: 3

<turn>

## Arrange

- Player 1 has Guard (1) in hand.
- Player 2 has Handmaid (4) and Priest (2) in hand.
- Player 3 has Baron (3) in hand.
- The deck has 11 cards remaining (top card is King (6)).
- It is Player 2's turn.

## Act

Player 2 plays Handmaid (4).

## Assert

- Handmaid (4) is face up in Player 2's discard pile.
- Player 2 is protected until their next turn.
- Player 2 has 1 card in hand: Priest (2).
- It is now Player 3's turn.

</turn>

<turn>

## Act

Player 3 draws a card and plays Baron (3), targeting Player 1.

## Assert

- Player 3 cannot target Player 2 because of Handmaid protection.
- Baron (3) is face up in Player 3's discard pile.
- It is now Player 1's turn.

</turn>

<turn>

## Act

Player 1 draws a card and plays Guard (1), targeting Player 3, guessing King (6).

## Assert

- Player 1 cannot target Player 2 because of Handmaid protection.
- Guard (1) is face up in Player 1's discard pile.
- It is now Player 2's turn.
- Player 2's Handmaid protection expires at the start of their turn.

</turn>

<turn>

## Act

Player 2 draws a card and plays Priest (2), targeting Player 1.

## Assert

- Priest (2) is face up in Player 2's discard pile.
- Player 2 is no longer protected (protection expired).
- Player 2 can now be targeted by other players.
- It is now Player 3's turn.

</turn>

# Prince on Other Player

Number of players: 2

<turn>

## Arrange

- Player 1 has Prince (5) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining (top card is King (6)).
- It is Player 1's turn.

## Act

Player 1 plays Prince (5) and targets Player 2.

## Assert

- Prince (5) is face up in Player 1's discard pile.
- Baron (3) is face up in Player 2's discard pile.
- Player 2 draws King (6) from the deck and now has it in hand.
- The deck has 11 cards remaining.
- Player 1 has 1 card in hand: Guard (1).
- It is now Player 2's turn.

</turn>

# Prince on Self

Number of players: 2

<turn>

## Arrange

- Player 1 has Prince (5) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining (top card is King (6)).
- It is Player 1's turn.

## Act

Player 1 plays Prince (5) and targets themselves.

## Assert

- Prince (5) is face up in Player 1's discard pile.
- Guard (1) is face up in Player 1's discard pile.
- Player 1 draws King (6) from the deck and now has it in hand.
- The deck has 11 cards remaining.
- It is now Player 2's turn.

</turn>

# Prince with Empty Deck

Number of players: 2

<turn>

## Arrange

- Player 1 has Prince (5) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck is empty (0 cards remaining).
- The set-aside card from setup is King (6).
- It is Player 1's turn.

## Act

Player 1 plays Prince (5) and targets Player 2.

## Assert

- Prince (5) is face up in Player 1's discard pile.
- Baron (3) is face up in Player 2's discard pile.
- Player 2 draws the set-aside King (6) and now has it in hand.
- The deck remains empty.
- It is now Player 2's turn.

</turn>

# King Trade Hands

Number of players: 2

<turn>

## Arrange

- Player 1 has King (6) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays King (6) and targets Player 2.

## Assert

- King (6) is face up in Player 1's discard pile.
- Player 1 now has Baron (3) in hand.
- Player 2 now has Guard (1) in hand.
- The players have successfully traded hands.
- It is now Player 2's turn.

</turn>

# Countess Forced Discard with King

Number of players: 2

<turn>

## Arrange

- Player 1 has Countess (7) and King (6) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Countess (7).

## Assert

- Countess (7) is face up in Player 1's discard pile.
- Player 1 must discard Countess when holding King or Prince.
- Player 1 has 1 card in hand: King (6).
- It is now Player 2's turn.

</turn>

# Countess Forced Discard with Prince

Number of players: 2

<turn>

## Arrange

- Player 1 has Countess (7) and Prince (5) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Countess (7).

## Assert

- Countess (7) is face up in Player 1's discard pile.
- Player 1 must discard Countess when holding King or Prince.
- Player 1 has 1 card in hand: Prince (5).
- It is now Player 2's turn.

</turn>

# Princess Elimination

Number of players: 2

<turn>

## Arrange

- Player 1 has Princess (8) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck has 12 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Princess (8).

## Assert

- Princess (8) is face up in Player 1's discard pile.
- Player 1 is immediately eliminated from the round.
- The round ends because only one player remains.
- Player 2 wins the round and receives 1 token of affection.

</turn>

# Round End with Deck Exhausted

Number of players: 2

<turn>

## Arrange

- Player 1 has Guard (1) in hand and has King (6) in their discard pile.
- Player 2 has Baron (3) in hand and has Priest (2) in their discard pile.
- The deck has 1 card remaining (top card is Prince (5)).
- It is Player 1's turn.
- Player 1 has 0 tokens, Player 2 has 0 tokens.

## Act

Player 1 draws Prince (5) from the deck.

## Assert

- Player 1 has 2 cards in hand: Guard (1) and Prince (5).
- The deck is now empty (0 cards remaining).
- It is still Player 1's turn.

</turn>

<turn>

## Act

Player 1 plays Guard (1) and targets Player 2, guessing King (6).

## Assert

- Guard (1) is face up in Player 1's discard pile.
- Player 2 is not eliminated (incorrect guess).
- Player 1 has 1 card in hand: Prince (5).
- It is now the end of the round and time to compare cards.
- Player 2 has 1 card in hand: Baron (3).
- Player 1 wins this round and receives 1 token of affection.

</turn>

# Tiebreaker by Discard Total

Number of players: 2

<turn>

## Arrange

- Player 1 has Prince (5) and King (6) in hand.
- Player 1's discard pile contains: Guard (1), Priest (2) (total value: 3).
- Player 2 has Handmaid (4) in hand.
- Player 2's discard pile contains: Guard (1), Priest (2), Prince (5) (total value: 8).
- The deck is empty (0 cards remaining).
- The set-aside card is Handmaid (4).
- It is Player 1's turn (final turn of round).

## Act

Player 1 plays Prince (5) and targets themselves.

## Assert

- King (6) is added to Player 1's discard pile.
- Player 1 draws the set-aside card a Handmaid (4).
- The Round is now over and time to compare cards.
- Both players compare their final cards.
- Both cards are equal Handmaid (4)
- Player 1 wins due to higher discard total (14 vs 8).
- Player 1 receives 1 token of affection.

</turn>

# Game End - 2 Players

Number of players: 2

<turn>

## Arrange

- Player 1 has 6 tokens of affection.
- Player 2 has 3 tokens of affection.
- Player 1 has King (6) and Guard (1) in hand.
- Player 2 has Baron (3) in hand.
- The deck is empty (0 cards remaining).
- It is Player 1's turn.
- This is the final turn of the current round.

## Act

Player 1 plays King (6) and targets Player 2.

## Assert

- King (6) is face up in Player 1's discard pile.
- Player 1 trades hands with Player 2.
- Player 1 has the Baron (3) in hand.
- Player 2 has the Guard (1) in hand.
- The round ends because the deck is exhausted.
- Player 1 wins the round and receives 1 token (now has 7 tokens).
- The game ends because Player 1 has reached 7 tokens.

</turn>

# Game End - 4 Players

Number of players: 4

<turn>

## Arrange

- Player 1 has 3 tokens of affection.
- Player 2 has 2 tokens of affection.
- Player 3 has 1 token of affection.
- Player 4 has 2 tokens of affection.
- Player 1 has Guard (1) and King (6) in hand.
- Player 2 has Baron (3) in hand.
- Player 3 has Handmaid (4) in hand.
- Player 4 has Priest (2) in hand.
- The deck has 10 cards remaining.
- It is Player 1's turn.

## Act

Player 1 plays Guard (1) and targets Player 2, guessing Baron (3).

## Assert

- Guard (1) is face up in Player 1's discard pile.
- Player 2 is eliminated (correct guess).
- Player 1 has 1 card in hand: King (6).
- It is now Player 3's turn.

</turn>

<turn>

## Act

Player 3 draws a card and plays Princess (8).

## Assert

- Princess (8) is face up in Player 4's discard pile.
- Player 4 is immediately eliminated.
- It is now Player 4's turn.

</turn>

<turn>

## Act

Player 4 draws plays Baron (3), targeting Player 1.

## Assert

- Baron (3) is face up in Player 1's discard pile.
- Player 3
- Player 1 has King (6)
- Player 4 has Priest (2)
- Player 4 is eliminated based on card comparison.
- The round ends because only one player remains.
- The Player 1 receives 1 token.
- Player 1 has 4 tokens and win the game.

</turn>
