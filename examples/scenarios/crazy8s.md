# Basic Valid Suit Match

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 3 cards: Ace of Hearts, 2 of Hearts, 3 of Spades.
- Player 2 has exactly 2 cards: King of Spades, Queen of Clubs.
- The top card on the discard pile is 4 of Spades.
- It is now Player 1's turn.

## Act
Player 1 plays 3 of Spades.

## Assert
- The top card on the discard pile is 3 of Spades.
- Player 1 has exactly 2 cards remaining.
- Player 2 has exactly 2 cards remaining.
- It is now Player 2's turn.

</turn>

<turn>

## Act
Player 2 plays King of Spades.

## Assert
- The top card on the discard pile is King of Spades.
- Player 2 has exactly 1 card remaining.
- It is now Player 1's turn.

</turn>

# Valid Rank Match

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 2 cards: Queen of Spades, Jack of Hearts.
- Player 2 has exactly 1 card: King of Diamonds.
- The top card on the discard pile is Queen of Diamonds.
- It is now Player 1's turn.

## Act
Player 1 plays Queen of Spades.

## Assert
- The top card on the discard pile is Queen of Spades.
- Player 1 has exactly 1 card remaining.
- Player 2 has exactly 1 card remaining.
- It is now Player 2's turn.

</turn>

# Eight Card Wild Play

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 2 cards: 8 of Clubs, Jack of Hearts.
- Player 2 has exactly 1 card: King of Diamonds.
- The top card on the discard pile is 3 of Diamonds.
- It is now Player 1's turn.

## Act
Player 1 plays 8 of Clubs.

## Assert
- The top card on the discard pile is 8 of Clubs.
- Player 1 has exactly 1 card remaining.
- Player 2 has exactly 1 card remaining.
- It is still Player 1's turn.

</turn>

<turn>

## Act
Player 1 declares spades as the new suit.

## Assert
- The top card on the discard pile is 8 of Clubs.
- The current suit is spades.
- Player 1 has exactly 1 card remaining.
- Player 2 has exactly 1 card remaining.
- It is now Player 2's turn.

</turn>

# Player Wins by Playing Last Card

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 3 cards: King of Hearts, 3 of Diamonds, 7 of Clubs.
- Player 2 has exactly 1 card: 6 of Spades.
- The top card on the discard pile is 4 of Spades.
- It is now Player 2's turn.

## Act
Player 2 plays 6 of Spades.

## Assert
- The top card on the discard pile is 6 of Spades.
- Player 2 has exactly 0 cards remaining.
- The game is over.
- Player 2 is declared the winner.

</turn>

# Forced Draw When No Valid Play

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 2 cards: Jack of Hearts, 5 of Clubs.
- Player 2 has exactly 1 card: King of Diamonds.
- The top card on the discard pile is Queen of Spades.
- The deck has at least 10 cards.
- It is now Player 1's turn.

## Act
Player 1 draws a card from the deck.

## Assert
- Player 1 has exactly 3 cards in hand.
- The deck has at least 9 cards remaining.
- It is now Player 2's turn.

</turn>

# Player Can Play Multiple Valid Cards

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 3 cards: Queen of Hearts, 7 of Diamonds, 8 of Clubs.
- Player 2 has exactly 2 cards: King of Hearts, 5 of Spades.
- The top card on the discard pile is Queen of Spades.
- It is now Player 1's turn.

## Act
Player 1 plays Queen of Hearts.

## Assert
- The top card on the discard pile is Queen of Hearts.
- Player 1 has exactly 2 cards remaining.
- Player 2 has exactly 2 cards remaining.
- It is now Player 2's turn.

</turn>

# Game State After Win Conditions

Number of players: 2

<turn>

## Arrange
- Player 1 has exactly 1 card: Queen of Hearts.
- Player 2 has exactly 2 cards: 5 of Clubs, 6 of Diamonds.
- The top card on the discard pile is Queen of Diamonds.
- It is now Player 1's turn.

## Act
Player 1 plays Queen of Hearts.

## Assert
- Player 1 has exactly 0 cards remaining.
- The game is over.
- Player 1 is declared the winner.

</turn>