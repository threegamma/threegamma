# Basic Attack and Enemy Defeat

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Hearts (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: 9 of Clubs, 9 of Diamonds, 3 of Spades.
- Player 2 has exactly 3 cards: 7 of Hearts, 6 of Clubs, 4 of Diamonds.
- The Tavern deck has at least 10 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Hearts yet.
- It is Player 1's turn.

## Act

Player 1 plays 9 of Clubs.

## Assert

- The Jack of Hearts has taken 18 damage (9 × 2 for clubs double damage).
- Player 1 has exactly 2 cards remaining.
- The 9 of Clubs is in the discard pile.
- It is Player 1's turn at Step 4 (suffering damage from enemy).

</turn>

<turn>

## Act

Player 1 discards 9 of Diamonds and the 3 of Spades to cover the Jack's 10 attack damage.

## Assert

- Player 1 has exactly 0 cards remaining.
- The discard pile contains: 9 of Clubs (played card and discarded), 9 of Diamonds (discarded), 3 of Spades (discarded).
- It is now Player 2's turn.

</turn>

<turn>

## Act

Player 2 plays 7 of Hearts.

## Assert

- These cards are shuffled and placed on the bottom of the deck (heal exceeded discard pile).
- The Jack of Hearts has taken 25 total damage (18 + 7).
- The Jack of Hearts is defeated (25 ≥ 20 health).
- The Jack of Hearts is in the discard pile face up (damage exceeded health exactly).
- The 7 of Hearts is in the discard pile.
- The next enemy from the Castle deck is now face up.
- It is Player 1's turn at Step 1 (skips Step 4, begins new turn against new enemy).

</turn>

# Exact Damage Defeat

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Spades (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 2 cards: 10 of Hearts, 10 of Diamonds.
- Player 2 has exactly 2 cards: 5 of Clubs, 5 of Hearts.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Spades yet.
- It is Player 1's turn.

## Act

Player 1 plays 10 of Hearts.

## Assert

- The Jack of Spades has taken 10 damage.
- Player 1 has exactly 1 card remaining.
- The 10 of Hearts is in the discard pile
- It is Player 1's turn at Step 4.

</turn>

<turn>

## Act

Player 1 discards 10 of Diamonds to cover the Jack's 10 attack damage.

## Assert

- Player 1 has exactly 0 cards remaining.
- It is now Player 2's turn.

</turn>

<turn>

## Act

Player 2 plays 5 of Clubs.

## Assert

- The Jack of Spades has taken 20 total damage (10 from the previous turn + 10 from clubs double damage).
- The Jack of Spades is defeated with exactly 20 damage.
- The Jack of Spades is placed face down on top of the Tavern deck (exact damage).
- The 10 of Hearts and 5 of Clubs (played cards) are in the discard pile.
- The next enemy from the Castle deck is now face up.
- It is Player 1's turn at Step 1.

</turn>

# Spade Shield Effect

Number of players: 2

<turn>

## Arrange

- The Castle deck has Queen of Hearts (30 health, 15 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: 8 of Spades, 7 of Hearts, 6 of Diamonds.
- Player 2 has exactly 3 cards: 5 of Spades, 4 of Clubs, 3 of Hearts.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Queen of Hearts yet.
- No shield value has been applied to the Queen of Hearts yet.
- It is Player 1's turn.

## Act

Player 1 plays 8 of Spades.

## Assert

- The Queen of Hearts has taken 8 damage.
- The Queen of Hearts has a shield value of 8 (reducing its attack from 15 to 7).
- Player 1 has exactly 2 cards remaining.
- It is Player 1's turn at Step 4.

</turn>

<turn>

## Act

Player 1 discards 7 of Hearts to cover the Queen's reduced 7 attack damage.

## Assert

- Player 1 has exactly 1 card remaining (6 of Diamonds).
- It is now Player 2's turn.

</turn>

<turn>

## Act

Player 2 plays 5 of Spades.

## Assert

- The Queen of Hearts has taken 13 total damage (8 + 5).
- The Queen of Hearts has a cumulative shield value of 13 (reducing its attack from 15 to 2).
- Player 2 has exactly 2 cards remaining.
- It is Player 2's turn at Step 4.

</turn>

<turn>

## Act

Player 2 discards 3 of Hearts to cover the Queen's reduced 2 attack damage.

## Assert

- Player 2 has exactly 1 card remaining (4 of Clubs).
- It is now Player 1's turn.

</turn>

# Combo Attack

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Diamonds (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 4 cards: 7 of Hearts, 7 of Clubs, 7 of Spades, 9 of Diamonds.
- Player 2 has exactly 3 cards: 6 of Hearts, 5 of Clubs, 4 of Spades.
- The Tavern deck has at least 10 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Diamonds yet.
- It is Player 1's turn.

## Act

Player 1 plays a combo of 7 of Hearts, 7 of Clubs, and 7 of Spades.

## Assert

- The Jack of Diamonds has taken 28 damage (7 + 14 from clubs double + 7).
- The Jack of Diamonds is defeated (28 ≥ 20 health).
- The Jack of Diamonds has a shield value of 7 (from the 7 of Spades, though enemy is defeated).
- All three 7s are in the discard pile along with the Jack of Diamonds.
- Player 1 has exactly 1 card remaining (9 of Diamonds).
- The next enemy from the Castle deck is now face up.
- It is Player 1's turn at Step 1 (skips Step 4).

</turn>

# Heart Suit Power (Heal)

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Clubs (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 2 cards: 6 of Hearts, 5 of Diamonds.
- Player 2 has exactly 2 cards: 4 of Clubs, 3 of Spades.
- The Tavern deck has exactly 10 cards remaining.
- The discard pile has exactly 5 cards.
- No damage has been dealt to the Jack of Clubs yet.
- It is Player 1's turn.

## Act

Player 1 plays 6 of Hearts.

## Assert

- The Jack of Clubs has taken 6 damage.
- The discard pile is now empty (was shuffled into Tavern deck).
- The Tavern deck has exactly 9 cards remaining (15 total after shuffle, minus 6 placed under deck).
- The 6 of Hearts is in the discard pile.
- Player 1 has exactly 1 card remaining.
- It is Player 1's turn at Step 4.

</turn>

# Diamond Suit Power (Draw Cards)

Number of players: 3

<turn>

## Arrange

- The Castle deck has Jack of Spades (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 4 cards (maximum hand size for 3 players is 6).
- Player 2 has exactly 5 cards.
- Player 3 has exactly 3 cards.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Spades yet.
- It is Player 1's turn.

## Act

Player 1 plays 5 of Diamonds.

## Assert

- The Jack of Spades has taken 5 damage.
- Player 1 has exactly 5 cards (4 original - 1 played + 2 drawn).
- Player 2 has exactly 6 cards (drew 2 cards).
- Player 3 has exactly 4 cards (drew 1 card, then drawing stopped at 5 total cards drawn).
- The 5 of Diamonds is in the discard pile.
- It is Player 1's turn at Step 4.

</turn>

# Animal Companion (Ace) Enhancement

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Hearts (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: 9 of Clubs, Ace of Spades, 7 of Diamonds.
- Player 2 has exactly 3 cards: 8 of Hearts, 6 of Clubs, 5 of Spades.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Hearts yet.
- It is Player 1's turn.

## Act

Player 1 plays 9 of Clubs with Ace of Spades as an Animal Companion.

## Assert

- The Jack of Hearts has taken 20 damage (10 × 2 for clubs double damage, where 10 = 9 + 1 from Ace).
- The Jack of Hearts has a shield value of 1 (from the Ace of Spades suit power).
- The Jack of Hearts is defeated (20 damage = 20 health).
- Both the 9 of Clubs and Ace of Spades are in the discard pile.
- The Jack of Hearts is placed face down on top of the Tavern deck (exact damage).
- Player 1 has exactly 1 card remaining (7 of Diamonds).
- The next enemy from the Castle deck is now face up.
- It is Player 2's turn at Step 1.

</turn>

# Enemy Immunity

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Diamonds (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: 8 of Diamonds, 7 of Hearts, 6 of Clubs.
- Player 2 has exactly 3 cards: 5 of Diamonds, 4 of Spades, 3 of Hearts.
- The Tavern deck has exactly 10 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Diamonds yet.
- It is Player 1's turn.

## Act

Player 1 plays 8 of Diamonds.

## Assert

- The Jack of Diamonds has taken 8 damage.
- Player 1 has exactly 2 cards remaining (diamond suit power did NOT activate due to immunity).
- The Tavern deck still has exactly 10 cards (no cards were drawn).
- The 8 of Diamonds is in the discard pile.
- It is Player 1's turn at Step 4.

</turn>

# Jester Negates Immunity

Number of players: 2

<turn>

## Arrange

- The Castle deck has Queen of Spades (30 health, 15 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: Jester, 9 of Spades, 7 of Hearts.
- Player 2 has exactly 3 cards: 8 of Clubs, 6 of Diamonds, 5 of Hearts.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Queen of Spades yet.
- The Queen of Spades has immunity to spades (no shield value applied yet).
- It is Player 1's turn.

## Act

Player 1 plays the Jester.

## Assert

- The Queen of Spades has taken 0 damage.
- The Queen of Spades immunity to spades is negated.
- Player 1 has exactly 2 cards remaining (9 of Spades, 7 of Hearts).
- The Jester is in the discard pile.
- Player 1 did not suffer damage from the enemy (skipped Step 4).
- It is still Player 1's turn (Jester player chooses who goes next, but hasn't chosen yet).

</turn>

<turn>

## Act

Player 1 chooses Player 1 to go next.

## Assert

- It is Player 1's turn at Step 1.

</turn>

<turn>

## Act

Player 1 plays 9 of Spades.

## Assert

- The Queen of Spades has taken 9 damage.
- The Queen of Spades has a shield value of 9 (spade suit power activated because immunity was negated).
- Player 1 has exactly 1 card remaining (7 of Hearts).
- It is Player 1's turn at Step 4.

</turn>

# Player Death and Game Loss

Number of players: 2

<turn>

## Arrange

- The Castle deck has King of Hearts (40 health, 20 attack) face up as the current enemy.
- Player 1 has exactly 2 cards: 8 of Clubs, 7 of Diamonds (total value 15, insufficient to cover 20 damage).
- Player 2 has exactly 3 cards: 9 of Hearts, 6 of Spades, 5 of Clubs.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the King of Hearts yet.
- It is Player 1's turn.

## Act

Player 1 plays 8 of Clubs.

## Assert

- The King of Hearts has taken 16 damage (8 × 2 for clubs double damage).
- Player 1 has exactly 1 card remaining (7 of Diamonds).
- It is Player 1's turn at Step 4.

</turn>

<turn>

## Act

Player 1 discards 7 of Diamonds (attempting to cover the King's 20 attack damage but only has 7 value).

## Assert

- Player 1 has exactly 0 cards remaining.
- Player 1 cannot discard enough cards to satisfy the 20 damage (only discarded 7).
- Player 1 dies.
- All players lose the game immediately.
- The game is over.

</turn>

# Yielding

Number of players: 3

<turn>

## Arrange

- The Castle deck has Jack of Clubs (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 3 cards: 9 of Hearts, 8 of Diamonds, 7 of Spades.
- Player 2 has exactly 3 cards: 6 of Clubs, 5 of Hearts, 4 of Diamonds.
- Player 3 has exactly 3 cards: 10 of Spades, 9 of Clubs, 8 of Hearts.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Clubs yet.
- No players have yielded this turn yet.
- It is Player 1's turn.

## Act

Player 1 yields (skips Steps 1-3, proceeds directly to Step 4).

## Assert

- The Jack of Clubs has taken 0 damage.
- Player 1 has exactly 3 cards remaining (no card was played).
- Player 1 has yielded this turn.
- It is Player 1's turn at Step 4.

</turn>

<turn>

## Act

Player 1 discards 9 of Hearts and 8 of Diamonds to cover the Jack's 10 attack damage.

## Assert

- Player 1 has exactly 1 card remaining (7 of Spades).
- It is now Player 2's turn.

</turn>

# Cannot Yield When All Others Have Yielded

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Hearts (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 2 cards: 9 of Clubs, 8 of Diamonds.
- Player 2 has exactly 2 cards: 7 of Hearts, 6 of Spades.
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Hearts yet.
- Player 2 has already yielded this turn.
- It is Player 1's turn.

## Act

Player 1 attempts to yield.

## Assert

- The yield action is invalid/rejected (Player 1 cannot yield because Player 2, the only other player, has already yielded this turn).
- It is still Player 1's turn at Step 1.
- Player 1 still has exactly 2 cards.

</turn>

# Deck Depletion During Diamond Draw

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Spades (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 2 cards: 6 of Diamonds, 5 of Hearts.
- Player 2 has exactly 2 cards: 4 of Clubs, 3 of Spades.
- The Tavern deck has exactly 3 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Spades yet.
- It is Player 1's turn.

## Act

Player 1 plays 6 of Diamonds.

## Assert

- The Jack of Spades has taken 6 damage.
- Player 1 has exactly 3 cards (1 original remaining + 2 drawn, then deck depleted).
- Player 2 has exactly 3 cards (drew 1 cards, then deck depleted).
- The Tavern deck has exactly 0 cards remaining (depleted).
- The 6 of Diamonds is in the discard pile.
- It is Player 1's turn at Step 4.

</turn>

# Maximum Hand Size Limit During Diamond Draw

Number of players: 2

<turn>

## Arrange

- The Castle deck has Jack of Hearts (20 health, 10 attack) face up as the current enemy.
- Player 1 has exactly 6 cards (at maximum hand size of 7 for 2 players, will draw 1).
- Player 2 has exactly 7 cards (at maximum hand size of 7 for 2 players).
- The Tavern deck has at least 5 cards remaining.
- The discard pile is empty.
- No damage has been dealt to the Jack of Hearts yet.
- It is Player 1's turn.

## Act

Player 1 plays 5 of Diamonds.

## Assert

- The Jack of Hearts has taken 5 damage.
- Player 1 has exactly 7 cards (6 original - 1 played + 2 drawn, capped at max).
- Player 2 has exactly 7 cards (skipped during draw because at maximum hand size).
- Only 2 cards were drawn total (both by Player 1, Player 2 was skipped).
- The 5 of Diamonds is in the discard pile.
- It is Player 1's turn at Step 4.

</turn>

# Win Condition - Defeat All Kings

Number of players: 2

<turn>

## Arrange

- The Castle deck has King of Spades (40 health, 20 attack) face up as the current enemy.
- This is the last enemy (all other Jacks, Queens, and Kings have been defeated).
- Player 1 has exactly 2 cards: 10 of Clubs, 10 of Hearts.
- Player 2 has exactly 2 cards: 10 of Diamonds, 10 of Spades.
- The Tavern deck has at least 5 cards remaining.
- The discard pile contains all previously defeated enemies.
- The King of Spades has already taken 20 damage.
- It is Player 1's turn.

## Act

Player 1 plays 10 of Clubs.

## Assert

- The King of Spades has taken 40 total damage (20 previous + 20 from clubs double damage).
- The King of Spades is defeated (40 damage = 40 health).
- All 12 enemies have been defeated.
- The players win the game.
- The game is over.

</turn>
