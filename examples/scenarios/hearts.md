# First Hand - Pass Left

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards: 2C, 5C, 9C, KC, 3H, 7H, JH, KH, 4S, 8S, QS, 2D, 6D.
- Player 2 has exactly 13 cards: 3C, 6C, 10C, AC, 4H, 8H, QH, AH, 5S, 9S, KS, 3D, 7D.
- Player 3 has exactly 13 cards: 4C, 7C, JC, QC, 2H, 5H, 9H, 10H, 6S, 10S, AS, 4D, 8D.
- Player 4 has exactly 13 cards: 8C, 2S, AD, 5D, 9D, 10D, JD, QD, KD, 7S, JS, 6H, 3S.
- This is the first hand (pass left).

## Act

- Player 1 passes QS, KH, JH to Player 2.
- Player 2 passes QH, AH, KS to Player 3.
- Player 3 passes AS, 10H, 9H to Player 4.
- Player 4 passes KD, QD, JD to Player 1.

## Assert

- Player 1 has exactly 13 cards: 2C, 5C, 9C, KC, 3H, 7H, 4S, 8S, 2D, 6D, KD, QD, JD.
- Player 2 has exactly 13 cards: 3C, 6C, 10C, AC, 4H, 8H, 5S, 9S, 3D, 7D, QS, KH, JH.
- Player 3 has exactly 13 cards: 4C, 7C, JC, QC, 2H, 5H, 6S, 10S, 4D, 8D, QH, AH, KS.
- Player 4 has exactly 13 cards: 8C, 2S, AD, 5D, 9D, 10D, 7S, JS, 6H, 3S, AS, 10H, 9H.

</turn>

# Opening Lead - Two of Clubs

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards including 2C.
- Player 2 has exactly 13 cards, including 5C.
- Player 3 has exactly 13 cards, including KC.
- Player 4 has exactly 13 cards, including 8C.
- This is the first trick of the hand.

## Act

Player 1 leads with 2C.

## Assert

- The trick contains 2C.
- It is Player 2's turn to play.

</turn>

<turn>

## Act

Player 2 plays 5C.

## Assert

- The trick contains 2C, 5C.
- It is Player 3's turn to play.

</turn>

<turn>

## Act

Player 3 plays KC. Player 4 plays 8C.

## Assert

- Player 3 wins the trick with KC (highest club).
- All players have exactly 12 cards remaining.
- It is Player 3's turn to lead the next trick.

</turn>

# First Trick Restriction - Cannot Play Hearts

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards including 2C.
- Player 2 has exactly 13 cards with no clubs and the 6D, 7H.
- Player 3 has exactly 13 cards.
- Player 4 has exactly 13 cards.
- Hearts have not been broken.
- This is the first trick of the hand.

## Act

Player 1 leads with 2C.

## Assert

- The trick contains 2C.
- Player 1 has exactly 12 cards remaining.
- It is Player 2's turn to play.

</turn>

<turn>

## Act

Player 2 attempts to play the 7H.

## Assert

- Player 2 cannot play hearts on the first trick.
- It is still Player 2's turn to play.

</turn>

# First Trick Restriction - Cannot Play Queen of Spades

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards including 2C.
- Player 2 has exactly 13 cards with no clubs but has QS.
- Player 3 has exactly 13 cards.
- Player 4 has exactly 13 cards.
- Hearts have not been broken.
- This is the first trick of the hand.

## Act

Player 1 leads with 2C. Player 2 attempts to play QS.

## Assert

- Player 2 cannot play Queen of Spades on the first trick.
- It is still Player 2's turn to play.

</turn>

# Breaking Hearts - Discarding Heart When Cannot Follow Suit

Number of players: 4

<turn>

## Arrange

- Player 1 has 12 cards, including 3C
- Player 2 has 12 cards, including 7H
- Player 3 has 12 cards, including 8C
- Player 4 has 12 cards, including KC
- Hearts have not been broken.
- It is Player 1's turn to lead.

## Act

- Player 1 leads with 3C.
- Player 2 plays 7H.
- Player 3 plays 8C.
- Player 4 plays KC.

## Assert

- Hearts are now broken.
- Player 4 wins the trick with KC.

# Hearts Broken - Can Now Lead Hearts

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 8 cards including hearts.
- Player 2 has exactly 8 cards.
- Player 3 has exactly 8 cards.
- Player 4 has exactly 8 cards.
- Hearts have been broken.
- It is Player 1's turn to lead.

## Act

Player 1 leads with JH.

## Assert

- The trick contains JH.
- Player 1 has exactly 7 cards remaining.
- It is Player 2's turn to play.
- Leading hearts is now allowed.

</turn>

# Queen of Spades Can Be Led Anytime

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 8 cards including QS.
- Player 2 has exactly 8 cards.
- Player 3 has exactly 8 cards.
- Player 4 has exactly 8 cards.
- Hearts have not been broken.
- It is Player 1's turn to lead.

## Act

Player 1 leads with QS.

## Assert

- The trick contains QS.
- Player 1 has exactly 7 cards remaining.
- It is Player 2's turn to play.
- Leading Queen of Spades is allowed even before hearts are broken.

</turn>

# Must Follow Suit When Possible

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 8 cards.
- Player 2 has exactly 8 cards including diamonds.
- Player 3 has exactly 8 cards.
- Player 4 has exactly 8 cards.
- It is Player 1's turn to lead.

## Act

Player 1 leads with KD.

## Assert

- The trick contains KD.
- Player 1 has exactly 7 cards remaining.
- It is Player 2's turn to play.

</turn>

<turn>

## Act

Player 2 attempts to play a heart instead of following diamonds.

## Assert

- The play is rejected.
- Player 2 must follow suit with a diamond.
- Player 2 still has exactly 8 cards.
- It is still Player 2's turn to play.

</turn>

# Basic Scoring - Hearts and Queen of Spades

Number of players: 4

<turn>

## Arrange

- The hand is complete (all 13 tricks played).
- Player 1 captured tricks containing: 3H, 7H, 9H.
- Player 2 captured tricks containing: 2H, 5H, QS.
- Player 3 captured tricks containing: 4H, 6H, 8H, 10H.
- Player 4 captured tricks containing: JH, QH, KH, AH.

## Act

Score the hand for all players.

## Assert

- Player 1 scores 3 points (3 hearts).
- Player 2 scores 15 points (2 hearts + Queen of Spades).
- Player 3 scores 4 points (4 hearts).
- Player 4 scores 4 points (4 hearts).
- Total points distributed: 26 points.

</turn>

# Shooting the Moon - Perfect Score

Number of players: 4

<turn>

## Arrange

- 12 tricks have been played.
- Player 1 captured tricks containing: 2H, 3H, 4H, 5H, 6H, 7H, 8H, 9H, 10H, JH, QH, KH, AH.
- Player 2 captured tricks containing no hearts or Queen of Spades.
- Player 3 captured tricks containing no hearts or Queen of Spades.
- Player 4 captured tricks containing no hearts or Queen of Spades.
- It's the final trick of the round.
- The 2S, 3S, and QS are in the current trick.
- Player 1 has the KS and it is their turn to play.

## Act

Player 1 plays the KS.

## Assert

- Player 1 scores 0 points (shot the moon).
- Player 2 scores 26 points (moon penalty).
- Player 3 scores 26 points (moon penalty).
- Player 4 scores 26 points (moon penalty).
- Total points distributed: 78 points.

</turn>

# Game End - Player Reaches 100 Points

Number of players: 4

<turn>

## Arrange

- Player 1's total score is 45 points.
- Player 2's total score is 67 points.
- Player 3's total score is 89 points.
- Player 4's total score is 98 points.
- It's the final trick of the round.
- Player 1 has taken 5 points in tricks (5 hearts).
- Player 2 has taken 5 points in tricks (5 hearts).
- Player 3 has taken 0 points in tricks.
- Player 4 has taken 16 points in tricks (3 hearts + Queen of Spades).
- The 3C, 7C, and 9C are in the current trick.
- Player 2 has the JC and it is their turn to play.

## Act

Player 2 plays the JC.

## Assert

- Player 1's total score is 50 points.
- Player 2's total score is 72 points.
- Player 3's total score is 89 points.
- Player 4's total score is 114 points.
- Player 4 has reached 100+ points.
- The game ends immediately.
- Player 1 has the lowest score and is declared the winner.

</turn>

# Second Hand - Pass Right

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards.
- Player 2 has exactly 13 cards.
- Player 3 has exactly 13 cards.
- Player 4 has exactly 13 cards.
- This is the second hand (pass right).

## Act

- Player 1 passes 3 cards to Player 4.
- Player 2 passes 3 cards to Player 1.
- Player 3 passes 3 cards to Player 2.
- Player 4 passes 3 cards to Player 3.

## Assert

- Each player still has exactly 13 cards.
- Cards have been passed to the right (counter-clockwise).
- The passing phase is complete.

</turn>

# Third Hand - Pass Across

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards.
- Player 2 has exactly 13 cards.
- Player 3 has exactly 13 cards.
- Player 4 has exactly 13 cards.
- This is the third hand (pass across).

## Act

- Player 1 passes 3 cards to Player 3.
- Player 2 passes 3 cards to Player 4.
- Player 3 passes 3 cards to Player 1.
- Player 4 passes 3 cards to Player 2.

## Assert

- Each player still has exactly 13 cards.
- Cards have been passed across the table.
- The passing phase is complete.

</turn>

# Fourth Hand - No Pass

Number of players: 4

<turn>

## Arrange

- Player 1 has exactly 13 cards.
- Player 2 has exactly 13 cards.
- Player 3 has exactly 13 cards.
- Player 4 has exactly 13 cards.
- This is the fourth hand (no pass).

## Act

Skip the passing phase entirely.

## Assert

- Each player still has exactly 13 cards.
- No cards were passed.
- The hand begins immediately with trick-taking.

</turn>
