# Basic Card Battle - Player 1 Wins

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 26 cards in their deck.
- Player 2 has exactly 26 cards in their deck.
- Player 1's top card is King of Hearts.
- Player 2's top card is 7 of Spades.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is King of Hearts.
- Player 2's revealed card is 7 of Spades.
- Player 1 wins the battle (King beats 7).
- Player 1 collects both cards.
- Player 1 has exactly 27 cards total.
- Player 2 has exactly 25 cards total.
- It is the next round.

</turn>

# Basic Card Battle - Player 2 Wins

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 26 cards in their deck.
- Player 2 has exactly 26 cards in their deck.
- Player 1's top card is 5 of Clubs.
- Player 2's top card is Ace of Diamonds.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is 5 of Clubs.
- Player 2's revealed card is Ace of Diamonds.
- Player 2 wins the battle (Ace beats 5).
- Player 2 collects both cards.
- Player 1 has exactly 25 cards total.
- Player 2 has exactly 27 cards total.
- It is the next round.

</turn>

# War - Basic Tie Resolution

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 15 cards in their deck.
- Player 1's next 5 cards are: Queen of Hearts, 3 of Clubs, 7 of Hearts, 9 of Diamonds, King of Spades.
- Player 2 has exactly 15 cards in their deck.
- Player 2's next 5 cards are: Queen of Spades, 2 of Hearts, 8 of Clubs, 4 of Spades, 6 of Diamonds.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is Queen of Hearts.
- Player 2's revealed card is Queen of Spades.
- The cards tie (both Queens).
- A war is declared.
- Both players must confirm readiness for war.

</turn>

<turn>

## Act

Both players place 3 cards face down and 1 card face up for war.

## Assert

- Player 1's face-up war card is King of Spades.
- Player 2's face-up war card is 6 of Diamonds.
- Player 1 wins the war (King beats 6).
- Player 1 collects all 10 cards from the table.
- Player 1 has exactly 20 cards total.
- Player 2 has exactly 10 cards total.
- It is the next round.

</turn>

# Double War - War Cards Also Tie

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 20 cards in their deck
- Player 2 has exactly 20 cards in their deck
- Player 1's cards from top to bottom: 8 of Hearts, 3 of Clubs, 7 of Hearts, 9 of Diamonds, Jack of Spades, 5 of Hearts, 10 of Clubs, 2 of Spades, Ace of Hearts, plus 11 other cards
- Player 2's cards from top to bottom: 8 of Clubs, 2 of Hearts, 8 of Spades, 4 of Spades, Jack of Diamonds, 6 of Diamonds, 9 of Hearts, 3 of Clubs, 4 of Diamonds, plus 11 other cards
- Both players are ready to flip their cards

## Act

Both players simultaneously reveal their top cards (8H vs 8C)

## Assert

- Player 1's revealed card is 8 of Hearts
- Player 2's revealed card is 8 of Clubs
- The cards tie (both 8s)
- A war is declared
- Both players must confirm readiness for war

</turn>

<turn>

## Act

Both players place 3 cards face down and 1 card face up for war

## Assert

- Player 1's face-up war card is Jack of Spades (4th card from top)
- Player 2's face-up war card is Jack of Diamonds (4th card from top)
- The war cards tie (both Jacks)
- Another war is declared
- Both players must confirm readiness for the second war

</turn>

<turn>

## Act

Both players place 3 more cards face down and 1 card face up for the second war

## Assert

- Player 1's face-up war card is Ace of Hearts (8th card from original top)
- Player 2's face-up war card is 4 of Diamonds (8th card from original top)
- Player 1 wins the second war (Ace beats 4)
- Player 1 collects all 18 cards from the table (2 initial + 8 from first war + 8 from second war)
- Player 1 has exactly 29 cards total (20 - 9 played + 18 collected)
- Player 2 has exactly 11 cards total (20 - 9 played)
- It is the next round

</turn>

# Card Ranking Verification - Ace High

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 26 cards in their deck.
- Player 2 has exactly 26 cards in their deck.
- Player 1's top card is Ace of Spades.
- Player 2's top card is King of Hearts.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is Ace of Spades.
- Player 2's revealed card is King of Hearts.
- Player 1 wins the battle (Ace beats King).
- Player 1 collects both cards.
- Player 1 has exactly 27 cards total.
- Player 2 has exactly 25 cards total.
- It is the next round.

</turn>

# Card Ranking Verification - Two Low

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 26 cards in their deck.
- Player 2 has exactly 26 cards in their deck.
- Player 1's top card is 3 of Hearts.
- Player 2's top card is 2 of Clubs.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is 3 of Hearts.
- Player 2's revealed card is 2 of Clubs.
- Player 1 wins the battle (3 beats 2).
- Player 1 collects both cards.
- Player 1 has exactly 27 cards total.
- Player 2 has exactly 25 cards total.
- It is the next round.

</turn>

# Game Victory - Player Captures All Cards

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 51 cards in their deck.
- Player 2 has exactly 1 card in their deck.
- Player 1's top card is King of Hearts.
- Player 2's top card is 7 of Spades.
- Both players are ready to flip their cards.

## Act

Both players simultaneously reveal their top cards.

## Assert

- Player 1's revealed card is King of Hearts.
- Player 2's revealed card is 7 of Spades.
- Player 1 wins the battle (King beats 7).
- Player 1 collects both cards.
- Player 1 has exactly 52 cards total.
- Player 2 has exactly 0 cards total.
- The game is over.
- Player 1 is declared the winner.

</turn>

# War with Insufficient Cards

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 10 cards in their deck
- Player 2 has exactly 3 cards in their deck
- Player 1's cards from top to bottom: 9 of Hearts, 3 of Clubs, 7 of Hearts, 2 of Diamonds, Queen of Spades, plus 5 other cards
- Player 2's cards from top to bottom: 9 of Clubs, 5 of Diamonds, King of Spades
- Both players are ready to flip their cards

## Act

Both players simultaneously reveal their top cards (9H vs 9C)

## Assert

- Player 1's revealed card is 9 of Hearts
- Player 2's revealed card is 9 of Clubs
- The cards tie (both 9s)
- A war is declared
- Player 2 has insufficient cards for a full war (needs 4 cards, has only 2 remaining)

</turn>

<turn>

## Act

Player 2 places all remaining cards (2 cards) for war, Player 1 places 4 cards as normal

## Assert

- Player 2's final card is King of Spades (used as war card)
- Player 1's face-up war card is Queen of Spades (4th card from original top)
- Player 2 wins the war (King beats Queen)
- Player 2 collects all cards from the table (1 + 1 revealed + 2 from P2 war + 4 from P1 war = 8 cards)
- Player 2 has exactly 8 cards total (3 - 3 played + 8 collected)
- Player 1 has exactly 5 cards total (10 - 5 played)
- It is the next round

</turn>
