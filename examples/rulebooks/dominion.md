# Dominion (Base Set, 2nd Edition)

A deck-building card game for 2-4 players. Players start with identical small decks and buy cards to improve their decks throughout the game.

## Objective

Accumulate the most **Victory Points (VP)** by game end. Victory points come from Victory cards in your deck.

## Setup

### Starting Decks

Each player starts with 10 cards:

- 7 Copper (treasure)
- 3 Estate (victory)

Shuffle and draw 5 cards as starting hand.

### Supply Piles

Create shared supply piles available to all players:

**Treasure Cards:**

- Copper: 60 cards (minus those in starting decks)
- Silver: 40 cards
- Gold: 30 cards

**Victory Cards:**

- Estate: 8 per player (minus starting decks) or 12 for 2 players
- Duchy: 12 cards
- Province: 12 cards (8 for 2 players)

**Curse Cards:**

- 10 per player minus one (e.g., 30 for 4 players, 20 for 3 players, 10 for 2 players)

**Kingdom Cards:**

- Choose 10 different Kingdom card types
- Each pile has 10 cards (or 12 for Victory-type Kingdom cards like Gardens)

## Turn Structure

Each turn has three phases in order:

### 1. Action Phase

- You may play **one** Action card from your hand
- Action cards can grant additional actions ("+1 Action", "+2 Actions")
- You can keep playing Action cards as long as you have actions remaining
- Skip if you have no Action cards or choose not to play any

### 2. Buy Phase

- Play any number of Treasure cards from your hand
- Total their coin values
- You have **1 Buy** by default (some cards grant additional buys)
- Purchase cards from supply piles costing up to your total coins
- Purchased cards go to your **discard pile**
- You may choose not to buy anything

### 3. Cleanup Phase

- Move ALL cards from play and hand to your discard pile
- Draw 5 new cards from your deck
- If deck is empty, shuffle discard pile to form new deck

## Game End

The game ends **immediately** when either:

1. The **Province** pile is empty, OR
2. Any **three** supply piles are empty

Count Victory Points in each player's entire deck (including discard pile and hand). Highest VP wins. Ties broken by fewest turns taken.

---

## Card Reference

### Treasure Cards

| Card   | Cost | Coins |
| ------ | ---- | ----- |
| Copper | 0    | 1     |
| Silver | 3    | 2     |
| Gold   | 6    | 3     |

### Victory Cards

| Card     | Cost | VP    |
| -------- | ---- | ----- |
| Estate   | 2    | 1 VP  |
| Duchy    | 5    | 3 VP  |
| Province | 8    | 6 VP  |
| Curse    | 0    | -1 VP |

### Kingdom Cards (26 total, pick 10 per game)

#### Cost 2

**Cellar** - Action

- +1 Action
- Discard any number of cards from your hand, then draw that many cards.

**Chapel** - Action

- Trash up to 4 cards from your hand.
- (Trashed cards are removed from the game permanently)

**Moat** - Action/Reaction

- +2 Cards
- Reaction: When another player plays an Attack card, you may reveal this from your hand to be unaffected by that Attack.

#### Cost 3

**Harbinger** - Action

- +1 Card
- +1 Action
- Look through your discard pile. You may put a card from it onto your deck.

**Merchant** - Action

- +1 Card
- +1 Action
- The first time you play a Silver this turn, +1 Coin.

**Vassal** - Action

- +2 Coins
- Discard the top card of your deck. If it's an Action card, you may play it.

**Village** - Action

- +1 Card
- +2 Actions

**Workshop** - Action

- Gain a card costing up to 4 coins.
- (Gained cards go to your discard pile)

#### Cost 4

**Bureaucrat** - Action/Attack

- Gain a Silver onto your deck.
- Each other player reveals a Victory card from their hand and puts it onto their deck, or reveals a hand with no Victory cards.

**Gardens** - Victory

- Worth 1 VP per 10 cards in your deck (rounded down).
- (A 45-card deck = 4 VP)

**Militia** - Action/Attack

- +2 Coins
- Each other player discards down to 3 cards in hand.

**Moneylender** - Action

- You may trash a Copper from your hand for +3 Coins.

**Poacher** - Action

- +1 Card
- +1 Action
- +1 Coin
- Discard a card per empty supply pile.

**Remodel** - Action

- Trash a card from your hand.
- Gain a card costing up to 2 coins more than the trashed card.

**Smithy** - Action

- +3 Cards

**Throne Room** - Action

- You may play an Action card from your hand twice.

#### Cost 5

**Bandit** - Action/Attack

- Gain a Gold.
- Each other player reveals the top 2 cards of their deck, trashes a revealed Treasure other than Copper, and discards the rest.

**Council Room** - Action

- +4 Cards
- +1 Buy
- Each other player draws a card.

**Festival** - Action

- +2 Actions
- +1 Buy
- +2 Coins

**Laboratory** - Action

- +2 Cards
- +1 Action

**Library** - Action

- Draw until you have 7 cards in hand, skipping any Action cards you choose to. Set aside skipped cards and discard them after.

**Market** - Action

- +1 Card
- +1 Action
- +1 Buy
- +1 Coin

**Mine** - Action

- You may trash a Treasure from your hand.
- Gain a Treasure to your hand costing up to 3 coins more than it.

**Sentry** - Action

- +1 Card
- +1 Action
- Look at the top 2 cards of your deck. Trash and/or discard any number of them. Put the rest back on top in any order.

**Witch** - Action/Attack

- +2 Cards
- Each other player gains a Curse.

#### Cost 6

**Artisan** - Action

- Gain a card to your hand costing up to 5 coins.
- Put a card from your hand onto your deck.

---

## Recommended Starting Kingdom Sets

**First Game (introductory):**
Cellar, Market, Merchant, Militia, Mine, Moat, Remodel, Smithy, Village, Workshop

**Big Money:**
Artisan, Bureaucrat, Council Room, Festival, Gardens, Laboratory, Market, Sentry, Throne Room, Witch

**Interaction:**
Bandit, Bureaucrat, Council Room, Festival, Library, Militia, Moat, Sentry, Witch, Village

---

## Implementation Notes

### Key Mechanics to Model

1. **Deck/Discard/Hand cycling**: When deck is empty and you need to draw, shuffle discard into new deck.

2. **Action chaining**: Track remaining actions. Start with 1. Cards like Village (+2 Actions) and Laboratory (+1 Action) allow playing multiple actions.

3. **Buy tracking**: Track remaining buys. Start with 1. Some cards grant +Buy.

4. **Coin tracking**: Accumulates during buy phase from played Treasures and action bonuses. Resets each turn.

5. **Trash pile**: Separate from discard. Trashed cards are permanently removed from the game.

6. **Attack/Reaction**: Attacks affect all other players. Players with Moat in hand may reveal it to block.

7. **Gaining cards**: "Gain" means take from supply to discard pile. "Gain to hand" means take to hand. "Gain onto deck" means on top of deck.

### Card Zones Per Player

- **Deck**: Face-down draw pile
- **Hand**: Private cards you can play
- **Discard**: Face-up pile of used cards (top card visible to all)
- **In Play**: Cards played this turn (visible to all)

### Shared Zones

- **Supply Piles**: Available cards to purchase/gain
- **Trash**: Permanently removed cards

### Turn State to Track

- Actions remaining (starts at 1)
- Buys remaining (starts at 1)
- Coins accumulated (starts at 0)
- Cards in play this turn
