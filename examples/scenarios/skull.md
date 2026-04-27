# Basic Round Win with Mat Flip

Number of players: 3

<turn>

## Arrange

- Player 1 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.
- Player 2 has 3 discs in hand.
- It is still the Getting Ready phase.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.
- Player 3 has 3 discs in hand.
- It is still the Getting Ready phase.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.
- Player 1 has 3 discs in hand.
- The phase is now Decision Making.
- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.
- The current bidder is Player 1.
- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- Player 2 has passed.
- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 3 has passed.
- Player 1 is the Challenger.
- The phase is now Resolve the Challenge.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing a Flower.

## Assert

- Player 1 has revealed 1 Flower disc.
- Player 1 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 1 flips Player 2's disc, revealing a Flower.

## Assert

- Player 1 has successfully completed the challenge.
- Player 1's mat is now Flower side up.
- All discs return to players' hands.
- Player 1 has 4 discs in hand.
- Player 2 has 4 discs in hand.
- Player 3 has 4 discs in hand.
- Player 2 is the starting player for the next round.

</turn>

# Challenge Failure - Opponent's Skull with Disc Loss

Number of players: 3

<turn>

## Arrange

- Player 1 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Skull disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.
- Player 2 has 3 discs in hand.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- The phase is now Decision Making.
- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 2 discs on their mat.
- Player 1 has 2 discs in hand.
- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 opens the bidding with a bid of 3.

## Assert

- The current bid is 3.
- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 passes.

## Assert

- Player 2 is the Challenger.
- The phase is now Resolve the Challenge.

</turn>

<turn>

## Act

Player 2 flips their own disc, revealing a Flower.

## Assert

- Player 2 has revealed 1 Flower disc.
- Player 2 needs to flip 2 more discs.

</turn>

<turn>

## Act

Player 2 flips Player 1's top disc, revealing a Flower.

## Assert

- Player 2 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 2 flips Player1's bottom disc, revealing a Skull.

## Assert

- Player 2 has failed the challenge.
- Player 1 will remove one of Player 2's discs from the game.

</turn>

<turn>

## Act

Player 1 removes one disc from Player 2's shuffled discs.

## Assert

- Player 2 has 3 discs remaining.
- All played discs return to players' hands (except the removed disc).
- Player 1 has 4 discs in hand.
- Player 3 has 4 discs in hand.
- Player 2 is the starting player for the next round.

</turn>

# Challenge Failure - Own Skull with Self-Elimination

Number of players: 3

<turn>

## Arrange

- Player 1 has 2 disc in hand (1, Flower, 1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places a Skull disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.
- Player 1 has 1 discs in hand.
- The phase is now Decision Making.

</turn>

<turn>
## Act
Player 1 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips Player 1's disc, revealing a Skull.

## Assert

- Player 1 has failed the challenge.
- Player 1 will remove one of their own discs from the game.

</turn>

<turn>

## Act

Player 1 removes one of their own discs.

## Assert

- Player 1 has 3 discs remaining.
- Player 2 is the starting player for the next round.

</turn>

# Winning the Game with Second Round Victory

Number of players: 3

<turn>

## Arrange

- Player 1 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is Flower side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 1 opens the bidding with a bid of 1.

## Assert

- The current bid is 1.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing a Flower.

## Assert

- Player 1 has successfully completed the challenge.
- Player 1 wins the game.
- The game is over.

</turn>

# Forced Bidding Rule

Number of players: 3

<turn>

## Arrange

- Player 1 has 1 discs in hand (1 Flower) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- The phase is now Decision Making.
- Player 1 has 0 discs in hand.
- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 is forced to open the bidding with a bid of 1.

## Assert

- The current bid is 1.
- The current bidder is Player 1.
- It is Player 2's turn.

</turn>

# Last Player Standing Victory

Number of players: 3

<turn>

## Arrange

- Player 1 has 1 disc in hand (1 Flower) and their mat is blank side up.
- Player 2 has 4 discs in hand (1 Skull) and their mat is blank side up.
- Player 3 has 1 disc in hand (1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Skull disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.
- Player 3 has 0 discs in hand.
- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing a Flower.

## Assert

- Player 1 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 1 flips Player 3's disc, revealing a Skull.

## Assert

- Player 1 has failed the challenge.
- Player 3 will remove one of Player 1's discs from the game.

</turn>

<turn>

## Act

Player 3 removes Player 1's only disc.

## Assert

- Player 1 has 0 discs remaining.
- Player 1 is eliminated from the game.
- Player 2 is the starting player for the next round.

</turn>

<turn>

## Act

Player 3 places a Skull disc face down on their mat.

## Assert

- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 2 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 2 is the Challenger.

</turn>

<turn>

## Act

Player 2 flips their own disc, revealing a Flower.

## Assert

- Player 2 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 2 flips Player 3's disc, revealing a Skull.

## Assert

- Player 2 has failed the challenge.
- Player 3 will remove one of Player 2's discs from the game.

</turn>

<turn>

## Act

Player 3 removes Player 2's only disc.

## Assert

- Player 2 has 0 discs remaining.
- Player 2 is eliminated from the game.
- Player 3 is the only remaining player.
- Player 3 wins the game.
- The game is over.

</turn>

# Last Chance Disc Variant - Receiving and Using

Number of players: 3

<turn>

## Arrange

- Player 1 has 2 discs in hand (1 Flower, 1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- The Last Chance disc is available in the supply.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 2 is the starting player.

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>
## Act
Player 2 places a Skull disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.
- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 2 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 outbids with a bid of 3.

## Assert

- The current bid is 3.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing a Flower.

## Assert

- Player 1 needs to flip 2 more discs.

</turn>

<turn>

## Act

Player 1 flips Player 2's disc, revealing a Skull.

## Assert

- Player 1 has failed the challenge.
- Player 2 will remove one of Player 1's discs from the game.

</turn>

<turn>

## Act

Player 2 removes one of Player 1's discs.

## Assert

- Player 1 has 1 disc remaining.
- Player 1 receives the Last Chance disc.
- The Last Chance disc is not available in the supply.
- Player 3 is the starting player for the next round.

</turn>

<turn>

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places the Last Chance disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.
- Player 1 has 1 disc in hand.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 3 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 1 passes.

## Assert

- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- Player 3 is the Challenger.

</turn>

<turn>

## Act

Player 3 flips their own disc, revealing a Flower.

## Assert

- Player 3 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 3 flips Player 1's disc, revealing the Last Chance disc (a Flower).

## Assert

- Player 3 has successfully completed the challenge.
- The Last Chance disc returns to the supply.
- Player 1 has 1 disc in hand.

</turn>

# Last Chance Disc Variant - Elimination While Using

Number of players: 3

<turn>

## Arrange

- Player 1 has 1 disc in hand (1 Skull) and their mat is blank side up.
- Player 1 also has the Last Chance disc.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 2 is the starting player.

## Act

Player 1 places the Last Chance disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 2 places a Skull disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.
- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 2 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 outbids with a bid of 3.

## Assert

- The current bid is 3.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing the Last Chance disc (a Flower).

## Assert

- Player 1 needs to flip 2 more discs.

</turn>

<turn>

## Act

Player 1 flips Player 2's disc, revealing a Skull.

## Assert

- Player 1 has failed the challenge.
- Player 2 will remove Player 1's only remaining disc from the game.

</turn>

<turn>

## Act

Player 2 removes Player 1's only disc.

## Assert

- Player 1 has 0 discs remaining.
- Player 1 is eliminated from the game.
- The Last Chance disc returns to the supply.
- Player 2 is the starting player for the next round.

</turn>

# Multiple Disc Placement Before Bidding

Number of players: 3

<turn>

## Arrange

- Player 1 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 2 is the starting player.

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Skull disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.
- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 2 discs on their mat.
- Player 2 has 2 discs in hand.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 2 discs on their mat.
- Player 3 has 2 discs in hand.

</turn>

<turn>

## Act

Player 1 places a Flower disc face down on their mat.

## Assert

- Player 1 has 2 discs on their mat.
- Player 1 has 2 discs in hand.

</turn>

<turn>

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 3 discs on their mat.
- Player 2 has 1 disc in hand.

</turn>

<turn>

## Act

Player 3 opens the bidding with a bid of 4.

## Assert

- The current bid is 4.
- It is Player 1's turn.

</turn>

<turn>

## Act

Player 1 passes.

## Assert

- It is Player 2's turn.

</turn>

<turn>

## Act

Player 2 outbids with a bid of 7.

## Assert

- The current bid is 7.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 2 is the Challenger.

</turn>

<turn>

## Act

Player 2 flips their top disc, revealing a Flower.

## Assert

- Player 2 needs to flip 6 more discs.

</turn>

<turn>

## Act

Player 2 flips their next disc, revealing a Flower.

## Assert

- Player 2 needs to flip 5 more discs.

</turn>

<turn>

## Act

Player 2 flips their next disc, revealing a Flower.

## Assert

- Player 2 needs to flip 4 more discs.

</turn>

<turn>

## Act

Player 2 flips Player 1's top disc, revealing a Flower.

## Assert

- Player 2 needs to flip 3 more discs.

</turn>

<turn>

## Act

Player 2 flips Player 1's next disc, revealing a Flower.

## Assert

- Player 2 needs to flip 2 more discs.

</turn>

<turn>

## Act

Player 2 flips Player 3's top disc, revealing a Flower.

## Assert

- Player 2 needs to flip 1 more disc.

</turn>

<turn>

## Act

Player 2 flips Player 3's bottom disc, revealing a Skull.

## Assert

- Player 2 has failed the challenge.
- Player 3 will remove one of Player 2's discs from the game.

</turn>

<turn>

## Act

Player 3 removes one of Player 2's discs.

## Assert

- Player 2 has 3 discs remaining.
- Player 3 is the starting player for the next round.

</turn>

# Self-Elimination Choosing Next Starting Player

Number of players: 3

<turn>

## Arrange

- Player 1 has 1 disc in hand (1 Skull) and their mat is blank side up.
- Player 2 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- Player 3 has 4 discs in hand (3 Flowers, 1 Skull) and their mat is blank side up.
- No discs are on any player's mat.
- It is the Getting Ready phase.
- Player 1 is the starting player.

## Act

Player 2 places a Flower disc face down on their mat.

## Assert

- Player 2 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 3 places a Flower disc face down on their mat.

## Assert

- Player 3 has 1 disc on their mat.

</turn>

<turn>

## Act

Player 1 places a Skull disc face down on their mat.

## Assert

- Player 1 has 1 disc on their mat.
- Player 1 has 0 discs in hand.
- The phase is now Decision Making.

</turn>

<turn>

## Act

Player 1 opens the bidding with a bid of 2.

## Assert

- The current bid is 2.

</turn>

<turn>

## Act

Player 2 passes.

## Assert

- It is Player 3's turn.

</turn>

<turn>

## Act

Player 3 passes.

## Assert

- Player 1 is the Challenger.

</turn>

<turn>

## Act

Player 1 flips their own disc, revealing a Skull.

## Assert

- Player 1 has failed the challenge.
- Player 1 will remove one of their own discs from the game.

</turn>

<turn>

## Act

Player 1 removes their own last disc.

## Assert

- Player 1 has 0 discs remaining.
- Player 1 is eliminated from the game.
- Player 1 chooses the next starting player.

</turn>

<turn>

## Act

Player 1 chooses Player 3 as the next starting player.

## Assert

- Player 3 is the starting player for the next round.
- Only Player 2 and Player 3 remain in the game.

</turn>
