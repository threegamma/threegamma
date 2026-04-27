---
slug: hidden-information
name: Hidden information and reveal
triggers: [hidden info, fog of war, secret, unrevealed, asymmetric information, bluffing, deduction, carrier trait, concealed card, face-down]
relatedSkills: [card-game, autonomous-behavior]
---

# Hidden information and reveal

Many games hinge on something the player cannot see. Opponent hands, the target word, a minesweeper board, a patrol route, genetic carrier traits, the order of a shuffled deck. Good design specifies not just what is hidden, but the shape of hiddenness — who from whom, how it's revealed, and what the player can infer along the way.

## Axes of hiddenness

- **Symmetric hidden** — same rules apply to everyone. Wordle's answer is hidden from all players. Minesweeper's mines are hidden from the sole player. Works in solo and multiplayer alike.
- **Asymmetric hidden** — players know different things. Mastermind's codemaker vs codebreaker. Hidden-role games. Trick-taking partial info (you see your hand but not opponents').
- **Partially observable** — some facets visible, some not. Poker (your cards + community cards). Fog of war (explored tiles + unknown). The space of what's observable is itself design content.
- **Hidden from both server and player** — genuinely random, resolved at reveal. A shuffled deck is hidden from everyone until drawn.
- **Hidden only from the player** — the server knows; the player infers. Mines placed at setup, carrier traits in breeding, the target word.

## What to hide

Name specifically, per game:

- Opponent hands, resources, scores (where competitive obscurity matters)
- Answer / solution / target
- Unrevealed board state (unflipped tiles, covered mines, unexplored fog)
- Hidden traits or carriers (genetics, disease, loyalty)
- Deck order, upcoming events, future encounters
- Patrol routes, enemy AI intent, procedural layout ahead of progress

If the spec says "some things are hidden," it's underdone. List them.

## When reveal happens

Reveal timing is as much a design choice as what's hidden. Options:

- **Action-triggered** — flipping a tile, playing a card to resolve, guessing a letter.
- **Phase boundary** — end of round, end of match.
- **Trickle** — clues, near-misses, partial hints (hot/cold, Wordle letter states).
- **Never** — some games end without revealing everything (full info only on replay, or simply never shown).

Specify what's shown on each reveal and what remains hidden. "The answer is revealed at game end" is clearer than "the answer is shown."

## The server / client boundary

This is where hidden info leaks. The server owns truth; the client sees only what the platform filters down. Rules:

- Hidden data lives in match state server-side; only the derived, per-player-safe view goes to the client.
- Per-player filtering: multiplayer games send different client state to different players (opponent hands stripped to counts, not contents).
- **Derived state can leak.** A list length, a tile's flipped-state timestamp, an order of animations — any of these can accidentally reveal the secret. Audit what's in the client payload.
- **Animation and timing can leak.** If the server takes longer to respond when the guess is close, observers learn something. Keep response shape invariant.
- **Match log / events can leak.** Don't emit "Alice has 3 aces" to anyone but Alice.

## Design tensions

- **Trickle vs reveal** — full reveal is satisfying but ends the tension early. Trickling (Wordle letter states, Mastermind pegs) creates the mid-game puzzle.
- **Player agency over hidden space** — can they narrow it, mark suspicions, note possibilities? Good deduction games give the player tools to reason; bad ones make them track it mentally.
- **Protect observation moments** — when a hidden thing is revealed, let the player see it before the game moves on. Don't auto-advance through the big moment.

## What to spec

- Exactly what is hidden and from whom
- How it is revealed, when, and to whom
- What trickles along the way
- What tools (marks, notes, guess history) the player has for reasoning
- What the client payload excludes (so the engineer builds the filter correctly)

## Pitfalls

- Vague spec ("hide the secret word") — doesn't say if the word ever shows in client state, if letter positions trickle, if the answer appears on loss.
- Leaking via client state — the full board went down to the client and the cells are just styled hidden. The player can inspect and win.
- Symmetry mistakes in multiplayer — one player sees what another shouldn't. Per-player filter must be explicit.
- Missing the trickle design — full-hidden, full-reveal with nothing in between makes for thin gameplay. Most deduction games need a middle layer of partial info.
- Treating randomness as hiding — a shuffled deck isn't hidden, it's unresolved. Design the reveal cadence regardless.
