# Example Game Coverage Matrix

Generated: 2026-03-19 | 15 games | 46 patterns

## COMPONENTS

| Pattern | Search | Docs | bb | cc | con | c8s | jg | lhk | mm | mem | oth | spb | svs | tca | wam | wrd | yah | Games |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Playing cards (Card + Fan) | ✓ | · | · | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Keyboard input | ✓ | · | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | ✓ | · | 2 |
| GameShell layout | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 15 |
| Loading overlay | ✓ | · | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | · | 1 ⚡ |
| Modal overlay | ✓ | · | · | · | · | · | ✓ | · | · | · | · | ✓ | · | · | · | · | · | 2 |
| TurnIndicator | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |

## INTERACTIONS

| Pattern | Search | Docs | bb | cc | con | c8s | jg | lhk | mm | mem | oth | spb | svs | tca | wam | wrd | yah | Games |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Drag-and-drop | ✓ | ✓ | · | · | · | ✓ | ✓ | · | · | · | · | · | · | ✓ | · | · | · | 3 |
| Drag-selection | ✓ | · | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Optimistic updates (Zustand store) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | 14 |
| Card fly animation | ✓ | · | · | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Live countdown timer | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |
| Real-time game elements (useTimedWindow) | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | 1 ⚡ |
| Swipe gesture (useSwipe) | ✓ | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Cascade animation (client replay) | ✓ | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Framer Motion animations | ✓ | · | ✓ | ✓ | ✓ | · | · | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 13 |
| Tutorial hints | ✓ | ✓ | ✓ | · | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | 13 |

## INPUT

| Pattern | Search | Docs | bb | cc | con | c8s | jg | lhk | mm | mem | oth | spb | svs | tca | wam | wrd | yah | Games |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Text input via action | ✓ | ✓ | · | · | ✓ | · | · | · | ✓ | · | · | ✓ | ✓ | · | · | ✓ | ✓ | 6 |
| Options / button selection | ✓ | ✓ | · | · | · | ✓ | · | · | · | · | · | · | · | ✓ | · | · | ✓ | 3 |
| Multi-select (pick N, then confirm) | ✓ | · | · | · | ✓ | · | · | · | · | · | · | ✓ | · | · | · | · | ✓ | 3 |
| Grid cell selection / placement | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | 1 ⚡ |
| Selected state toggle | ✓ | · | · | ✓ | · | · | ✓ | · | · | · | · | · | · | ✓ | · | · | · | 3 |
| Number / digit input | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |
| Grid swap (match-3 / tile slide) | ✓ | · | · | ✓ | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | 2 |
| Reorder / ranking (drag list) | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |

## SERVICES

| Pattern | Search | Docs | bb | cc | con | c8s | jg | lhk | mm | mem | oth | spb | svs | tca | wam | wrd | yah | Games |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| LLM calls | ✓ | ✓ | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | · | 1 ⚡ |
| LLM demonstrations/entropy | ✓ | ✓ | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | · | 1 ⚡ |
| Content loading (daily) | ✓ | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |
| Content loading (static/non-daily) | ✓ | ✓ | · | · | ✓ | · | · | ✓ | · | · | · | · | · | · | · | · | · | 2 |
| PlayerContent (persistent player data) | ✓ | ✓ | · | · | · | · | · | ✓ | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| WordService | ✓ | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | ✓ | · | 2 |
| TopicService | ✓ | · | · | · | · | · | · | · | · | · | · | · | ✓ | · | · | · | · | 1 ⚡ |
| EffectService | ✓ | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |
| RandomService (shuffle/deal/randomChoice) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | · | ✓ | ✓ | · | ✓ | · | ✓ | ✓ | · | ✓ | 10 |
| EmbeddingService (semantic similarity) | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | **NONE** |
| ImageService (random photos) | ✓ | ✓ | · | · | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Events (toast + animate + sound) | ✓ | ✓ | · | · | ✓ | ✓ | · | · | · | · | · | · | ✓ | ✓ | ✓ | · | · | 5 |

## GAME STRUCTURE

| Pattern | Search | Docs | bb | cc | con | c8s | jg | lhk | mm | mem | oth | spb | svs | tca | wam | wrd | yah | Games |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Phase stack (push/pop) | ✓ | ✓ | · | · | · | ✓ | · | · | · | · | · | ✓ | · | · | · | · | · | 2 |
| Phase reset (new round) | ✓ | ✓ | · | · | · | · | · | ✓ | · | · | · | · | · | ✓ | · | · | ✓ | 3 |
| Timer-based scoring | ✓ | ✓ | ✓ | · | ✓ | · | ✓ | · | ✓ | ✓ | · | · | ✓ | · | ✓ | ✓ | · | 8 |
| onResign handler | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | · | 12 |
| Daily playStyle | ✓ | ✓ | · | · | · | · | ✓ | · | · | · | · | · | · | · | · | · | · | 1 ⚡ |
| Turn-based multiplayer | ✓ | ✓ | · | · | · | ✓ | · | · | · | · | ✓ | · | · | ✓ | · | · | · | 3 |
| Simultaneous multiplayer | ✓ | ✓ | · | · | · | · | · | · | · | · | · | · | · | · | · | · | ✓ | 1 ⚡ |
| Asset declarations (Prefabs + custom images) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | ✓ | 14 |
| Competitive leaderboard | ✓ | ✓ | · | · | · | ✓ | · | · | · | · | ✓ | · | · | ✓ | · | · | ✓ | 4 |
| Score-based leaderboard (high/low) | ✓ | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | ✓ | ✓ | · | ✓ | ✓ | · | ✓ | ✓ | · | 11 |

## Gaps

Patterns with **zero** game examples:

- **TurnIndicator** (components) — search ✓, docs ·
- **Live countdown timer** (interactions) — search ✓, docs ·
- **Number / digit input** (input) — search ✓, docs ·
- **Reorder / ranking (drag list)** (input) — search ✓, docs ·
- **Content loading (daily)** (services) — search ✓, docs ✓
- **EffectService** (services) — search ✓, docs ✓
- **EmbeddingService (semantic similarity)** (services) — search ✓, docs ·
