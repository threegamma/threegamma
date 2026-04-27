---
slug: card-game
name: Card-based game substrate
triggers: [card game, playing cards, deck, hand, cards, card deck, card hand, dealt cards, draw pile, discard pile, card back, face down card]
relatedSkills: [hidden-information]
---

# Card-based game substrate

Cards are a format, not a genre. Trick-taking, shedding, set-collection, solitaire, drafting, poker, and many roguelikes all use cards but have fundamentally different decision structures. This skill covers what's shared across all card-based games: the platform's card infrastructure, the hidden/shown duality, zone movement, and interaction patterns. Load the relevant archetype skill for genre-specific guidance.

## What makes cards distinct as a format

Cards have properties that distinguish them from other game objects (tiles, tokens, grid cells):

- **Two-faced.** A card has a front (content) and a back (hidden). This duality is intrinsic — a card that's always visible isn't functioning as a card, it's a token. The hidden/shown state is a first-class design concern.
- **Zone-based movement.** Cards travel between named zones: deck → hand → play area → discard → score pile. Each zone has its own visibility rules (deck is hidden, hand is private to one player, play area is public). Designing a card game means designing the zone graph.
- **Private collections.** Hands are per-player private state. The platform filters what each player sees in their clientState — opponents see card backs and counts, not contents. This is automatic but the PM must design around it: what the player can infer from visible information, what's truly hidden.
- **Order matters.** Deck order, hand arrangement, play order within a trick — sequence is often mechanically significant.

## Platform card infrastructure

**Standard playing-card prefab (`STANDARD_PLAYING_CARDS`):** 52-card deck with card-back images, suit/rank constants (Spades, Hearts, Diamonds, Clubs × Ace through King), and helpers (create deck, shuffle, deal). Use this whenever the game uses a standard deck. Don't reinvent suits, ranks, or card images.

**Card component and fan layout:** The platform's Card components render hands as a fan with automatic sizing. Cards support tap selection and drag-and-drop with tap fallback. Card-flight animations handle movement between zones (deal from deck, play to table, collect trick).

**Card-action sound set (`SOUNDS_CARD_ACTIONS`):** Deal, play, flip, shuffle, collect sounds. Declare this in the manifest for any card game.

**Custom card sets:** For non-standard decks (Uno-style power cards, custom suits, game-specific cards), define the card catalog in the content service. Each card definition needs: an identifier, display properties (name, description, image or icon), and mechanical properties (value, suit/color/type, special effects). The platform renders custom cards the same way as standard cards — the Card component handles it.

## Designing the zone graph

Every card game has zones. Name them explicitly:

- **Deck / Draw pile** — face-down, ordered. Players draw from the top. What happens when it's exhausted? Reshuffle discard? Game ends? This edge case must be specified.
- **Hand** — private to one player. What's the starting size? Is there a hand limit? Can the player rearrange their hand (for planning, not mechanical effect)?
- **Play area / Table / Trick area** — public. Where cards go when played. Does order matter (trick sequence)? Do cards accumulate (tableau) or clear (trick collection)?
- **Discard pile** — public or private? Face-up or face-down? Can players draw from it (Rummy) or is it dead?
- **Score pile / Collected tricks** — where won cards go. Usually hidden and irrelevant until scoring.
- **Tableau / Board** — for solitaire and spatial card games. Cards placed in a persistent arrangement.

Not every game has every zone. A simple trick-taking game has: deck, hands, trick area, score piles. Solitaire has: stock, waste, tableau columns, foundations. Name what exists and how cards move between them.

## Interaction patterns for cards

- **Tap to select, tap target to play** — player taps a card in hand, it lifts to indicate selection, then taps the destination (trick area, discard, tableau column). Most common pattern.
- **Drag with tap fallback** — for spatial movement (solitaire column moves, hand-to-table plays). Always design tap-first; drag is an enhancement.
- **Multi-select for melds** — when the player plays multiple cards as a group (a set, a run, a pair+wild). Use the platform's multi-select with confirm pattern. The action's input constraints specify what constitutes a valid group.
- **Fan hand with auto-sizing** — hands of 5–8 cards display cleanly in the fan. For larger hands (13 in Bridge, variable in Rummy), the fan compresses and may need a scrollable tray. Note this in the spec if hand size can exceed ~10.

## Hidden information and cards

Cards are the most common vehicle for hidden information. The platform handles per-player filtering automatically, but the PM must design what each player can see and infer:

- **Your hand:** always fully visible to you.
- **Opponent hands:** card backs + count by default. Some games reveal partial info (one face-up card in Stud poker).
- **Deck:** hidden from everyone. Top card is unknown until drawn.
- **Discard pile:** usually face-up and public. The history of discards is often the primary information channel in set-collection games.
- **Play area / trick:** public once played.

See `hidden-information` for the full design space. The key card-specific concern: **don't leak hand contents through client state.** The full hand array exists server-side; the client receives only the current player's hand plus card-back placeholders for opponents.

## What to spec for any card game

- The card set (standard 52, with/without jokers, or custom — with full card list)
- The zone graph (which zones exist, how cards move between them, what's visible in each)
- Deal rules (how many cards to each player, any face-up/face-down split)
- The draw mechanic (from deck, from discard, from another player, drafted from a pool — or none)
- The deck-exhaustion rule (reshuffle, game ends, no more draws)
- Hand limit (if any)
