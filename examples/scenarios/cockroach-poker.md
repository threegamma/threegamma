# Accept with Correct Guess on Truthful Claim

Number of players: 3

<turn>

## Arrange

- Player 1 has a Cockroach and a Bat card in hand.
- Player 1 has no face-up cards in front of them.
- Player 2 has no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Cockroach card face down in front of Player 2 and claims ""This is a Cockroach.""

## Assert

- Player 2 must respond (Accept or Pass).
- Player 1 has a Bat card in hand.
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""true.""

## Assert

- Player 1 has a Bat card in hand.
- Player 1 has 1 Cockroach face-up in front of them.
- Player 2 has no face-up cards in front of them.
- It is Player 1's turn.

</turn>

# Accept with Incorrect Guess on Truthful Claim

Number of players: 3

<turn>

## Arrange

- Player 1 has a Spider card in hand.
- Player 2 has no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Spider card face down in front of Player 2 and claims ""This is a Spider.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""false.""

## Assert

- The Spider card is now face-up in front of Player 2.
- Player 2 has 1 Spider face-up in front of them.
- It is Player 2's turn.

</turn>

# Accept with Correct Guess on Bluff

Number of players: 3

<turn>

## Arrange

- Player 1 has a Rat card in hand.
- Player 2 has no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Rat card face down in front of Player 2 and claims ""This is a Fly.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""false.""

## Assert

- The Rat card is now face-up in front of Player 1.
- Player 1 has 1 Rat face-up in front of them.
- It is Player 1's turn.

</turn>

# Accept with Incorrect Guess on Bluff

Number of players: 3

<turn>

## Arrange

- Player 1 has a Bat card in hand.
- Player 2 has no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Bat card face down in front of Player 2 and claims ""This is a Toad.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""true.""

## Assert

- The Bat card is now face-up in front of Player 2.
- Player 2 has 1 Bat face-up in front of them.
- It is Player 2's turn.

</turn>

# Single Pass Then Accept

Number of players: 3

<turn>

## Arrange

- Player 1 has a Cockroach card in hand.
- Player 2 and Player 3 have no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Cockroach card face down in front of Player 2 and claims ""This is a Cockroach.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 peeks at the card and passes it face down to Player 3, claiming ""This is a Spider.""

## Assert

- The card is now face down in front of Player 3 awaiting response.
- Player 3 must respond (Accept or Pass).
- Player 3 cannot pass the card back to Player 2.

</turn>

<turn>

## Act

Player 3 accepts and guesses ""false.""

## Assert

- The Cockroach card is now face-up in front of Player 2.
- Player 2 has 1 Cockroach face-up in front of them.
- It is Player 2's turn.

</turn>

# Multiple Passes Through Chain

Number of players: 4

<turn>

## Arrange

- Player 1 has a Fly card in hand.
- All players have no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Fly card face down in front of Player 2 and claims ""This is a Fly.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 peeks at the card and passes it face down to Player 3, claiming ""This is a Rat.""

## Assert

- The card is now face down in front of Player 3 awaiting response.
- Player 3 cannot pass the card back to Player 2.

</turn>

<turn>

## Act

Player 3 peeks at the card and passes it face down to Player 4, claiming ""This is a Toad.""

## Assert

- The card is now face down in front of Player 4 awaiting response.
- Player 4 cannot pass the card back to Player 3.

</turn>

<turn>

## Act

Player 4 accepts and guesses ""false.""

## Assert

- The Fly card is now face-up in front of Player 4.
- Player 4 has 1 Fly face-up in front of them.
- It is Player 4's turn.

</turn>

# Two-Player Game No Pass Option

Number of players: 2

<turn>

## Arrange

- 10 cards have been removed from the deck before dealing.
- Player 1 has 27 cards in hand including a Cockroach card.
- Player 2 has 27 cards in hand.
- Player 1 and Player 2 have no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Cockroach card face down in front of Player 2 and claims ""This is a Cockroach.""

## Assert

- Player 2 must Accept (Pass is not available in 2-player games).
- The card is face down in front of Player 2 awaiting response.
- Player 1 has 26 cards remaining in hand.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""true.""

## Assert

- The Cockroach card is now face-up in front of Player 1.
- Player 1 has 1 Cockroach face-up in front of them.
- It is Player 1's turn.

</turn>

# Loss by Collecting Four of Same Creature

Number of players: 3

<turn>

## Arrange

- Player 1 has a Cockroach card in hand.
- Player 2 has 3 Cockroach cards face-up in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Cockroach card face down in front of Player 2 and claims ""This is a Spider.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""true.""

## Assert

- The Cockroach card is now face-up in front of Player 2.
- Player 2 has 4 Cockroach cards face-up in front of them.
- Player 2 loses immediately.
- The game ends with Player 2 as the loser.

</turn>

# Loss by Running Out of Cards in Hand

Number of players: 3

<turn>

## Arrange

- Player 1 has exactly 1 card in hand: a Fly card.
- Player 1 has 2 Fly cards face-up in front of them.
- Player 2 has cards in hand.
- It is Player 1's turn.

## Act

Player 1 places the Fly card face down in front of Player 2 and claims ""This is a Rat.""

## Assert

- Player 1 has 0 cards in hand.
- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 accepts and guesses ""true.""

## Assert

- The Fly card is now face-up in front of Player 1.
- Player 1 has 3 Fly cards face-up in front of them.
- Player 1 has 0 cards in hand.
- Player 1 loses immediately (ran out of cards in hand).
- The game ends with Player 1 as the loser.

</turn>

# Pass Restriction to Non-Giver

Number of players: 3

<turn>

## Arrange

- Player 1 has a Toad card in hand.
- All players have no face-up cards in front of them.
- It is Player 1's turn.

## Act

Player 1 places a Toad card face down in front of Player 2 and claims ""This is a Toad.""

## Assert

- Player 2 must respond (Accept or Pass).
- The card is face down in front of Player 2 awaiting response.

</turn>

<turn>

## Act

Player 2 peeks at the card and passes it face down to Player 3, claiming ""This is a Rat.""

## Assert

- The card is now face down in front of Player 3 awaiting response.
- Player 3 can Accept or Pass to Player 1, but not back to Player 2 (the immediate giver).
- The restriction prevents passing back to the immediate giver only.

</turn>
