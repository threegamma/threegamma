---
slug: shedding-climbing
name: Shedding and climbing
triggers: [shedding, climbing, uno, crazy eights, president, asshole, big two, tien len, daifugo, speed, slap jack, last card, go out, empty hand, play or draw, match suit, match rank, reverse, skip, wild card, draw two, draw four]
relatedSkills: [card-game, hidden-information]
---

# Shedding and climbing

The user wants the race to empty their hand. Players play cards that match a condition or beat the previous play, and the last player holding cards loses. Uno, President/Asshole, Crazy Eights, Big Two, Tien Len, Speed. The energy is competitive and disruptive — skip cards, reversals, forced draws — with tension building as hand sizes shrink toward the finish.

## Reshape to the platform

These games are naturally turn-based. The main reshape concerns:

- **"Real-time" shedding (Speed, Slapjack)** doesn't compile. Reshape to timed turns: each player has a short window (3–5 seconds) to play, creating urgency without requiring simultaneous action.
- **"Uno!" call mechanic** (announcing last card) is a social rule that needs explicit server-side support. Either enforce it as a mandatory action (player must tap a button before playing their second-to-last card) or drop it.
- **Power card stacking** (draw-2 on top of draw-2) is a house rule, not a standard rule. Decide one way and spec it — don't leave it ambiguous.

## The core experience

The feeling is *gleeful disruption*. The pleasure isn't in careful planning (that's trick-taking) — it's in the swing of fortunes. You're about to win, then someone hits you with a draw-four and you're back to holding seven cards. You've been waiting for the right moment to play your skip card and deny the leader their winning turn.

The rhythm alternates between comfort (playing cards smoothly, hand shrinking) and crisis (forced draws, reversals, being targeted by power cards). The best moments are dramatic reversals — going from nearly out to deeply behind, or vice versa.

In climbing variants, the feeling shifts toward *positional dominance*. Playing a strong combination isn't just shedding cards — it's asserting control over the round, forcing others to pass or waste their best cards to beat you.

## The structural decisions

1. **Subfamily.** Identify which the user is reaching for:
   - **Shedding** (Uno, Crazy Eights): play one card matching the discard pile by suit or rank. If you can't, draw. Tempo is individual.
   - **Climbing** (President, Big Two): play combinations that beat the previous play by rank. Others must beat or pass. Last to play leads next. Tempo is competitive.
   - "Uno-like" → shedding. "President-like" → climbing. Cards must match a pile → shedding. Cards must beat the previous play → climbing.

2. **Power cards.** The signature of the archetype:
   - **Skip** — next player loses their turn.
   - **Reverse** — play direction flips.
   - **Draw N** — next player draws N cards and usually loses their turn.
   - **Wild** — playable on anything; player names the new active suit/color.
   - **Wild Draw N** — wild + forced draw.
   - **Combination breakers** (climbing) — cards or combos that reset the round or beat any play.
   - Be specific: which cards have which effects, whether effects stack, whether power cards can be played defensively.

3. **Draw penalty.** What happens when a player can't or won't play:
   - **Draw one and pass** — low penalty (Uno standard).
   - **Draw until you can play** — harsh; can swing hand sizes dramatically.
   - **Must pass, no draw** — climbing games typically have no draw pile.
   - **What when the draw pile is exhausted?** Reshuffle discard? No more draws? Must spec.

4. **Going out.** What triggers when a player empties their hand:
   - **First out wins, game ends** — simplest.
   - **First out wins the round, play continues to rank remaining players** — President-style hierarchy.
   - **Last card warning** — must announce when down to one card; failure = penalty draw.
   - **Can you go out on a power card?** Spec this — many house rules forbid ending on a wild or draw card.

5. **Round structure and scoring.** Single-round or multi-round:
   - **Single round** — first out wins. Clean for casual play.
   - **Points for cards remaining** — losers score penalty points based on hand (number cards at face value, power cards higher). Play to a threshold.
   - **Positional ranking** — President assigns ranks that carry into the next round via card exchange. The hierarchy is the meta-game.
   - For climbing with card exchange: specify how many cards, which direction, and whether power cards are excluded from "best/worst."

### Shedding-specific: match condition
What makes a card playable on the current discard — suit or rank, rank only, color or number, any card on wild.

### Climbing-specific: combinations and rank order
What groupings can be played (singles, pairs, triples, straights, full houses), whether the lead's combination type must be matched, and the full rank ordering (which cards beat which — climbing games have wide variation here).

## Composition

Almost always:
- `card-game` — the substrate: standard or custom deck, fan layout, hidden hands

Often:
- `hidden-information` — hand contents are private; card counting and tracking discards is the information game

Rarely:
- `resource-economy` — shedding games rarely have currency beyond the cards themselves
- `difficulty-escalation` — difficulty comes from opponents, not mechanical escalation

## Defaults

- **2–6 players.** Shedding games scale well. Climbing games are best at 4–5.
- **Sequential turns, one direction** (with reverse cards flipping direction in shedding games).
- **Win/loss or high-score leaderboard** depending on whether scoring is per-round or per-game.
- **Standard play style.** Daily variants are unnatural for this archetype.

## Common over-asks

- **"Shedding game with trick-taking."** Different archetypes. In shedding, you play to discard; in trick-taking, you play to win the trick. Clarify which determines scoring.
- **"Real-time shedding (Speed, Slapjack)."** Reshape to timed turns: short timer per turn creates urgency without requiring simultaneous action.
- **"Hundreds of power card types."** More effects doesn't mean more fun — it means more rules and more edge cases. Cap at a handful of distinct effects, each creating a clear decision moment.

## What to spec

- The card set (standard or custom, with full card list and per-card properties)
- The match/beat condition (what makes a play valid)
- Every power card effect, with stacking/chaining rules
- Draw rules (how many, from where, what when draw pile is exhausted)
- Going-out rules (can you end on a power card, must you announce last card, what happens to remaining players)
- Round structure (single round, multi-round with scoring, positional ranking)
- For climbing: valid combination types, the full rank ordering, round-clearing rules
- For positional games: the card exchange rules between rounds (how many cards, which direction, what's excluded)

## Pitfalls

- **Ambiguous stacking.** Can a draw-2 be played on top of another draw-2 to chain the penalty? This is the single most common house-rule dispute. Spec it explicitly.
- **Unplayable hands.** If the draw penalty is harsh and the match condition is strict, players can get stuck with unplayable hands. Ensure there's always an out — either wilds, or draw-until-you-can-play.
- **Going out on a power card feels unfair.** Ending the game with a draw-four so the next player can't respond is dramatic but feels cheap to the victim. Decide whether it's allowed and own the design choice.
- **Climbing with no combination variety.** If only singles are played, climbing is just "play a higher card." The interesting decisions come from choosing when to play pairs vs singles, whether to break up a strong combination, when to pass strategically.
