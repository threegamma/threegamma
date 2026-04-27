---
slug: trick-taking
name: Trick-taking
triggers: [trick-taking, trick taking, trump, bid, spades, hearts, euchre, bridge, whist, pinochle, tarot card game, follow suit, lead card, reneging, void suit]
relatedSkills: [card-game, hidden-information]
---

# Trick-taking

The user wants a game of reading opponents through constrained card play. Players play one card each into a trick; the highest card wins and takes it. Hearts, Spades, Bridge, Euchre, Whist, Pinochle, and many regional variants. Despite surface differences, every trick-taking game answers the same small set of design questions.

## Reshape to the platform

Trick-taking games are naturally turn-based and map directly. The platform's card prefab, fan layout, and card-flight animations handle the substrate. The main concern:

- **Suit-following is enforced server-side.** The server must validate that a player follows suit when able. Never trust the client — reneging detection is a hard rule, not a UI hint.
- **Per-player hidden hands are automatic.** The platform filters clientState per player. Opponents see card backs and counts, not contents. See `hidden-information`.
- **Partnership communication is implicit only.** In partnership games (Spades, Bridge), partners cannot communicate directly. The cards they play are the only signal. No side channel.

## The core experience

The feeling is *controlled inference under constraint*. You see your hand; you don't see opponents' hands. Every card you play reveals information and constrains your remaining options. Good play is about tracking what's been played, reading what opponents are void in, and sequencing your hand to maximize control.

The tension lives in the gap between what you know and what you suspect. You're fairly sure the opponent is void in clubs — do you lead your King now or hold it? Your partner played unusually low — are they signaling weakness or saving their ace?

The satisfaction is twofold: *tactical* (playing the right card at the right moment) and *deductive* (correctly reading the table). A trick-taking game that doesn't reward inference is just card-matching.

## The structural decisions

1. **Suit following.** Almost always mandatory. If the lead suit is in your hand, you must play it. This is the load-bearing rule — it constrains choices, creates voids, and enables trump plays. Decide:
   - Must follow suit? (standard — yes)
   - What happens if you can't follow? (play any card, including trump)
   - Is reneging enforced server-side? (must be yes)

2. **Trump.** A suit that beats all other suits regardless of rank:
   - **Fixed trump** — one suit is always trump (Spades in Spades).
   - **Bid-determined trump** — winning bidder names trump (Bridge, Euchre).
   - **No trump** — highest card of the lead suit wins (Hearts, some Bridge contracts).
   - **Turned trump** — a card is flipped from the deck to determine trump.

3. **Bidding.** Whether players predict how many tricks they'll take before play begins:
   - **No bid** — play and score based on tricks taken (Hearts).
   - **Individual bid** — each player bids independently; score rewards accuracy (Spades, Oh Hell).
   - **Partnership bid** — one partner's bid commits the pair (Bridge).
   - **Auction bid** — competitive bidding for the right to name trump or lead (Bridge, Euchre).

4. **Scoring.** What tricks are worth:
   - **Tricks are good** — more tricks = more points (Spades, Bridge). Overbidding is penalized.
   - **Tricks are bad** — certain cards carry penalty points; avoid winning them (Hearts).
   - **Exact bid bonus** — hitting your bid exactly pays more than going over (Oh Hell, Spades).
   - **Slam / sweep bonuses** — taking all tricks (or none) earns a large bonus.
   - **Card-specific scoring** — certain cards in won tricks are worth different amounts (Pinochle).

5. **Partnerships.** Whether players are teamed:
   - **Individual** — everyone for themselves (Hearts, Oh Hell).
   - **Fixed partnerships** — sitting across from your partner (Spades, Bridge). Partners share scores and bids.
   - **Variable partnerships** — the bid winner picks a partner or plays alone (Euchre call-up variant).

## Composition

Almost always:
- `card-game` — the substrate: standard deck or custom, fan layout, card-flight animations, hidden hands
- `hidden-information` — hands are the primary hidden state; inference from play history is the core skill

Rarely:
- `resource-economy` — trick-taking games rarely have currency; scoring is the economy
- `difficulty-escalation` — difficulty comes from opponent skill, not mechanical escalation

## Defaults

- **4 players** is the natural fit for a 52-card deck. 3 players needs a subset deck. 2-player trick-taking exists but plays differently.
- **Sequential turns, clockwise.** Simultaneous play doesn't work — follow-suit depends on seeing the lead.
- **Win/loss leaderboard** for partnership games. **High-score** for individual scoring games.
- **Standard play style.** Daily variants are unnatural — the game depends on the deal and the opponents, not a shared puzzle.

## Common over-asks

- **"Trick-taking with set-collection."** Different archetypes. In trick-taking, you play to win the trick; in set-collection, you hold cards to form groups. Clarify which determines scoring.
- **"Special power cards."** This works — bowers, jokers, or special-rank cards. Design them as cards with unusual rank (above the ace, or as permanent trump). Keep trick-resolution clean.
- **"Solo trick-taking."** Rare. The tension comes from reading opponents. If the user wants a solo card puzzle, that's `solitaire-puzzle`.
- **"Real-time trick-taking."** Doesn't make sense for the genre. Trick-taking is inherently sequential — follow-suit depends on seeing the lead.

## What to spec

- The card set (standard 52? a subset? with jokers? custom?)
- The deal: how many cards per player, any remainder (kitty)
- The suit-following rule and what happens when void
- The trump rule (fixed, bid-determined, none, turned)
- The bidding rule (none, individual, partnership, auction) with valid bid range
- The trick resolution rule: highest card of lead suit wins unless trumped; highest trump among multiple trumps wins
- The lead rule: who leads the first trick, who leads subsequent tricks (trick winner)
- The scoring formula: what tricks/cards are worth, bid accuracy bonuses/penalties, game-winning threshold
- Number of rounds to a full game (or play to a score target)
- Partnership arrangement if applicable
- Edge cases: breaking trump/hearts, shooting the moon/slam, last trick bonus, misdeal handling, renege enforcement

## Pitfalls

- **Missing edge cases.** Every trick-taking game has them — what happens on a tie, can trump be led before it's broken, what if the deck doesn't divide evenly. If a rule has a well-known edge case, the PM must spec it or the engineer will guess wrong.
- **No bid tension.** In bidding games, the bid must be consequential. If overbidding is free (no penalty), players bid high every time and the system collapses.
- **Shooting the moon / slam unspecified.** If a player takes all penalty cards (Hearts) or all tricks, is there a special outcome? This is often the most exciting moment in the game — leaving it unspecified wastes it.
- **Partnership communication leak.** In partnership games, per-player filtering must ensure partners can't see each other's hands. The only communication channel is the cards played.
