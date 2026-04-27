# Basic Draw from Deck

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards in hand
- Player 2 has 3 cards in hand
- The discard pile has 1 card
- The deck has at least 10 cards
- It is Player 1's turn
- No player has knocked

## Act

Player 1 draws a card from the deck

## Assert

- Player 1 has exactly 4 cards in hand
- The deck contains at least 9 cards
- It is Player 1's turn

</turn>

# Basic Discard After Drawing

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: 7 of Hearts, 8 of Hearts, 9 of Clubs
- Player 2 has 3 cards in hand
- The discard pile has 1 card
- The top card in deck is Ace of Diamonds

## Act

Player 1 draws from the deck

## Assert

- Player 1 has 4 cards in their hand: 7 of Hearts, 8 of Hearts, 9 of Clubs, Ace of Diamonds
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 discards the 9 of Clubs

## Assert

- Player 1 has 3 cards in their hand: 7 of Hearts, 8 of Hearts, Ace of Diamonds

</turn>

# Draw from Discard Pile

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Hearts, 2 of Hearts, Jack of Clubs
- Player 2 has 3 cards: 10 of Spades, Queen of Spades, King of Spades
- The discard pile consists of exactly 1 card: 8 of Hearts
- It is Player 1's turn
- No player has knocked

## Act

Player 1 draws 8 of Hearts from the discard pile

## Assert

- Player 1 has 4 cards in their hand: Ace of Hearts, 2 of Hearts, Jack of Clubs, 8 of Hearts
- The discard pile is empty
- It is Player 1's turn
- Player 1 must discard a card

</turn>

# Cannot Discard Just-Drawn Card from Discard Pile

Number of players: 2

<turn>

## Arrange

- Player 1 has exactly 3 cards: Ace of Hearts, 2 of Hearts, Jack of Clubs
- Player 2 has 3 cards: 10 of Spades, Queen of Spades, King of Spades
- The discard pile has the 8 of Hearts in it
- It is Player 1's turn

## Act

Player 1 draws to the 8 of Hearts from the discard pile

## Assert

- It is still Player 1's turn and they must discard a card
- The discard action is not available for 8 of Hearts
- Player 1 has exactly 4 cards, including the 8 of Hearts
- The discard pile is empty

</turn>

# Player Knocks

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Hearts, Jack of Hearts, Queen of Spades
- Player 2 has 3 cards: 7 of Clubs, 8 of Clubs, 9 of Diamonds
- Player 1 has exactly 2 lives
- Player 2 has exactly 2 lives
- The discard pile has 1 card
- It is Player 1's turn
- No player has knocked

## Act

Player 1 knocks

## Assert

- Player 1 is the knocker
- The game is in final round phase
- It is Player 2's turn
- Player 2 must take their final turn

</turn>

# Blitz

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Spades, Jack of Spades, 9 of Hearts
- Player 2 has 3 cards: 7 of Clubs, 8 of Diamonds, King of Hearts
- Player 1 has 2 lives
- Player 2 has 1 life
- The discard pile has 1 card
- The top card in deck is 10 of Spades
- It is Player 1's turn

## Act

Player 1 draws from the deck

## Assert

- Player 1 has 4 cards in their hand: Ace of Spades, Jack of Spades, 10 of Spades, 9 of Hearts
- It is still Player 1's turn

</turn>

<turn>

## Act

Player 1 discards 9 of Hearts

## Assert

- Player 2 has exactly 0 lives
- Player 2 is eliminated

</turn>

# Round Scoring - Normal Case

Number of players: 3

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Hearts, Jack of Hearts, 2 of Clubs
- Player 2 has 3 cards: 7 of Spades, 8 of Spades, 9 of Spades
- Player 3 has 3 cards: 2 of Diamonds, 3 of Hearts, 4 of Clubs
- Player 1 has exactly 2 lives
- Player 2 has exactly 2 lives
- Player 3 has exactly 2 lives
- Player 1 is the knocker and has had their final turn
- Player 2 has had their final turn
- It is Player 3's turn
- The top card in deck is 2 of Spades

## Act

Player 3 draws from the deck

## Assert

- Player 3 has exactly 4 cards: 2 of Diamonds, 3 of Hearts, 4 of Clubs, 2 of Spades
- It is still Player 3's turn

</turn>

<turn>

## Act

Player 3 discards the 2 of Spades

## Assert

- Player 1 has exactly 2 lives
- Player 2 has exactly 2 lives
- Player 3 has exactly 1 life
- No player is eliminated

</turn>

# Knocker Penalty - Loses Two Lives

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: 7 of Hearts, 8 of Hearts, 2 of Clubs
- Player 2 has 3 cards: Ace of Spades, Jack of Spades, 4 of Spades
- Player 1 has 3 lives
- Player 2 has exactly 1 life
- It is Player 1's turn
- The top card in deck is 2 of Hearts

## Act

Player 1 knocks

## Assert

- It is Player 2's turn

</turn>

<turn>

## Act

Player 2 draws from the deck

## Assert

- Player 2 has exactly 4 cards: Ace of Spades, Jack of Spades, 4 of Spades, 2 of Hearts
- It is still Player 2's turn

</turn>

<turn>

## Act

Player 2 discards the 2 of Hearts

## Assert

- Player 1 has exactly 1 life
- Player 2 has exactly 1 life
- No player is eliminated

</turn>

# Player Elimination

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Hearts, Jack of Hearts, 5 of Clubs
- Player 2 has 3 cards: 2 of Spades, 3 of Diamonds, 4 of Hearts
- Player 1 has exactly 1 life
- Player 2 has exactly 1 life
- Player 1 is the knocker and has taken their final turn
- It is Player 2's turn
- The top card in deck is 2 of Hearts

## Act

Player 2 draws from the deck

## Assert

- Player 2 has exactly 4 cards: 2 of Spades, 3 of Diamonds, 4 of Hearts, 2 of Hearts
- It is still Player 2's turn

</turn>

<turn>

## Act

Player 2 discards the 2 of Hearts

## Assert

- Player 1 has exactly 1 life
- Player 2 has exactly 0 lives
- Player 2 is eliminated
- The game is over
- Player 1 is the winner

</turn>

# Same Suit Scoring

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: 7 of Hearts, 8 of Hearts, 9 of Hearts
- Player 2 has 3 cards: Ace of Spades, King of Clubs, Queen of Diamonds
- Player 1 has exactly 2 lives
- Player 2 has exactly 2 lives
- Player 1 is the knocker and has taken their final turn
- It is Player 2's turn
- The game is in final round phase
- The top card in deck is 10 of Hearts

## Act

Player 2 draws from the deck

## Assert

- Player 2 has 4 cards in their hand: Ace of Spades, King of Clubs, Queen of Diamonds, 10 of Hearts
- It is still Player 2's turn

</turn>

<turn>

## Act

Player 2 discards the 10 of Hearts

## Assert

- Player 1 has exactly 2 lives
- Player 2 has exactly 1 life
- No player is eliminated

</turn>

# Mixed Suits - Highest Single Card

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 cards: Ace of Hearts, King of Spades, Queen of Clubs
- Player 2 has 3 cards: 7 of Hearts, 8 of Hearts, 6 of Diamonds
- Player 1 has 2 lives
- Player 2 has 2 lives
- Player 2 knocked; it's player 1's final turn in the round
- The top card in deck is 10 of Hearts

## Act

Player 1 draws the 10 of Hearts from the deck and discards it.

## Assert

- Player 1 has 1 life
- Player 2 has 2 lives

</turn>
