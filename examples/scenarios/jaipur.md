# Initial Setup

Number of players: 2

<turn>

## Arrange

- Game is newly initialized with 2 players

## Act

No action required (validating initial game setup)

## Assert

- Market has exactly 5 cards (3 camels + 2 goods cards)
- Both players have 5 cards between their hand and their herd
- Stock pile contains exactly 40 cards (55 total - 3 market camels - 2 market goods - 5 P1 hand - 5 P2 hand)
- Discard pile has exactly 0 cards
- All 6 goods token piles are present (Diamonds, Gold, Silver, Cloth, Spice, Leather)
- Three bonus token piles are present (for 3, 4, and 5 cards sold)
- Camel token is available (worth 5 rupees, not yet claimed)
- Exactly 3 Seals of Excellence are available
- Neither player has any Seals of Excellence
- It is Player 1's turn

</turn>

# Market Exchange

Number of players: 2

<turn>

## Arrange

- Player 1's hand has exactly 5 cards: 2 Diamonds, 1 Gold, 1 Cloth, 1 Spice
- Player 1 has 1 camel in their herd
- Market has exactly 5 cards: 2 Leather, 1 Silver, 2 Diamonds
- It is Player 1's turn

## Act

Player 1 attempts to exchange 1 Diamond for 1 Silver

## Assert

- Exchange is rejected (must exchange at least 2 for 2)
- Player 1's hand still has exactly 5 cards (hand unchanged)
- Market unchanged (2 Leather, 1 Silver, 2 Diamonds)
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 attempts to exchange 1 Diamond and 1 Gold for 1 Silver and 1 Diamond

## Assert

- Exchange is rejected (cannot take and return same goods type)
- Player 1's hand still has exactly 5 cards (hand unchanged)
- Market unchanged (2 Leather, 1 Silver, 2 Diamonds)
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 exchanges 1 Diamond and 1 Camel for 1 Silver and 1 Leather

## Assert

- Exchange succeeds (valid 2-for-2 exchange)
- Player 1's hand has exactly 6 cards: 1 Silver, 1 Leather, 1 Diamond, 1 Cloth, 1 Spice, 1 Gold
- Player 1 has 0 camels in their herd
- Market has exactly 5 cards: 1 Leather, 3 Diamonds, 1 Camel
- It is now Player 2's turn

</turn>

# Take Single Good

Number of players: 2

<turn>

## Arrange

- Player 1 has two cards in their hand: 1 Silver, 1 Leather
- Market has two cards: 1 Diamond, 1 Gold
- It is Player 1's turn
- The top card of the deck is 1 Cloth

## Act

Player 1 takes the diamond from the market

## Assert

- Player 1 has three cards in their hand: 1 Silver, 1 Leather, 1 Diamond
- Market has two cards: 1 Gold, 1 Cloth
- It is now Player 2's turn

</turn>

# Take All Camels

Number of players: 2

<turn>

## Arrange

- Player 1 has two cards in their hand: 1 Silver, 1 Leather
- Player 1 has 1 camel in their herd
- Market has four cards: 1 Diamond, 1 Gold, 2 Camel
- It is Player 1's turn

## Act

Player 1 attempts to take 1 Camel from the market

## Assert

- Action is rejected (must take all camels)
- Player 1's hand still has exactly 2 cards: 1 Silver, 1 Leather
- Market still has four cards: 1 Diamond, 1 Gold, 2 Camel
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 takes all camels from the market

## Assert

- Player 1 has two cards in their hand: 1 Silver, 1 Leather
- Player 1 has 3 camels in their herd
- Market is refilled to exactly 4cards
- It is now Player 2's turn

</turn>

# Sell Cards

Number of players: 2

<turn>

## Arrange

- Player 1 has two cards in their hand: 2 Silvers
- Player 2 has four cards in their hand: 4 Golds
- No bonus tokens have been claimed
- It is Player 1's turn

## Act

Player 1 attempts to sell 1 silver

## Assert

- Action is rejected (must sell at least 2)
- Player 1's hand still has exactly 2 cards: 2 Silvers
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 sells 2 silvers

## Assert

- Action is successful
- Player 1's hand has exactly 0 cards
- Player 1 has 0 bonus tokens
- It is now Player 2's turn

</turn>

<turn>

## Act

Player 2 sells all 4 Golds and draws a 4 cards sold bonus token

## Assert

- Player 2's hand has exactly 0 cards
- Player 2 has 1 4 cards sold bonus token
- It is now Player 1's turn

</turn>

# End of Round - Good Tokens Depleted

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 4 cards in hand: 4 Leather
- Player 1 has 3 camels in their herd
- Player 1 has tokens worth 35 rupees
- Player 2 has exactly 3 cards in hand: 2 Spice, 1 Cloth
- Player 2 has 5 camels in their herd
- Player 2 has tokens worth 28 rupees
- Neither player has a seal of excellence
- Diamond tokens are depleted (0 remaining)
- Gold tokens are depleted (0 remaining)
- Leather tokens have exactly 2 remaining (both worth 1 rupee each - the last 2 of 9 total)
- All other token piles have tokens remaining
- The top 4 card sale bonus token is worth 5 rupees (valid values: 4, 4, 5, 5, 6, 6)
- It is Player 1's turn

## Act

Player 1 sells 4 Leather and claims 2 leather tokens and 1 4 card sale bonus token

## Assert

- The round is over
- Player 1 scores 42 (35 + 2 for each leather token + 5 for the 4 card sale bonus token)
- Player 2 scores 33 (28 + 5 for the camel token)
- Player 1 has 1 seal of excellence
- Player 2 has 0 seals of excellence
- A new round begins

# End of Round - Deck Runs Out

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 4 cards in hand
- Player 1 has 6 camels in their herd
- Player 1 has tokens worth 50 rupees
- Player 1 has 1 Seal of Excellence
- Player 2 has exactly 3 cards in hand
- Player 2 has 4 camels in their herd
- Player 2 has tokens worth 44 rupees
- Player 2 has 0 Seals of Excellence
- Market has exactly 5 cards: 2 Diamonds, 3 Camels
- Deck has exactly 2 cards remaining
- It is Player 1's turn

## Act

Player 1 takes all camels from the market

## Assert

- The round is over (deck depleted while refilling market)
- Player 1 scores 55 (50 + 5 for the camel token)
- Player 2 scores 44
- Player 1 has 2 Seals of Excellence
- Player 2 has 0 Seals of Excellence
- The game is over, Player 1 wins

</turn>

# End of Round - Tiebreaker

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 3 cards in hand: 3 Spice
- Player 1 has 6 camels in their herd
- Player 1 has tokens worth exactly 40 rupees
- Player 1 has exactly 3 bonus tokens
- Player 1 has exactly 7 goods tokens
- Player 1 has 0 Seals of Excellence
- Player 2 has exactly 0 cards in hand
- Player 2 has 6 camels in their herd
- Player 2 has tokens worth exactly 50 rupees
- Player 2 has exactly 4 bonus tokens
- Player 2 has exactly 4 goods tokens
- Player 2 has 0 Seals of Excellence
- Diamond tokens are depleted (0 remaining)
- Gold tokens are depleted (0 remaining)
- Spice tokens have exactly 7 remaining (all 7 tokens: 3, 3, 2, 2, 2, 1, 1 - none taken yet)
- The top 3 card sale bonus token is worth 2 rupees (valid values: 1, 1, 2, 2, 2, 3, 3)
- It is Player 1's turn

## Act

Player 1 sells 3 Spice and claims 3 spice tokens (worth 3 + 3 + 2 = 8 rupees) and 1 3 card sale bonus token (worth 2 rupees)

## Assert

- The round is over (3 goods token types depleted: Diamond, Gold, Spice)
- Player 1 scores 50 (40 + 8 for spice tokens + 2 for bonus token, no camel token)
- Player 2 scores 50 (no camel token awarded, tied at 6 camels each)
- Tied on wealth (50 vs 50)
- First tiebreaker: Both have 4 bonus tokens (tied - P1 started with 3, gained 1)
- Second tiebreaker: Player 1 has 10 goods tokens (7 + 3), Player 2 has 4 goods tokens
- Player 1 wins the tiebreaker (more goods tokens)
- Player 1 has 1 Seal of Excellence
- Player 2 has 0 Seals of Excellence
- A new round begins

</turn>
