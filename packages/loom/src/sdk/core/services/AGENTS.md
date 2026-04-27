# Services

Services provide external capabilities to game logic. Access via `services.*` in phases.

All service methods return Promises. Always await service calls.

## Colors

Use `bg-game-*` and `text-game-*` CSS classes from `loom-client/styles.css` for consistent theming. These are Tailwind v4 theme tokens registered via `@theme inline`.

**Available tokens:**

| Token                  | Purpose                        |
| ---------------------- | ------------------------------ |
| `game-success`         | Correct answers, wins (green)  |
| `game-error`           | Wrong answers, failures (red)  |
| `game-warning`         | Partial matches, hints (amber) |
| `game-primary`         | Brand primary                  |
| `game-secondary`       | Brand secondary                |
| `game-accent`          | Brand accent                   |
| `game-text`            | Default text                   |
| `game-text-muted`      | Secondary/muted text           |
| `game-text-on-primary` | Text on primary backgrounds    |
| `game-interactive`     | Playable/tappable elements     |
| `game-highlight`       | Selection highlights           |
| `game-border`          | Borders                        |
| `game-disabled`        | Disabled elements              |

```tsx
<div className="bg-game-success text-game-text-on-primary">Correct!</div>
<div className="bg-game-error text-game-text-on-primary">Wrong</div>
<span className="text-game-text-muted">Current Suit:</span>
<div className="bg-game-interactive">Tap to play</div>
```

**Never hardcode Tailwind colors** like `bg-yellow-400`. Always use `bg-game-*` / `text-game-*` tokens so colors respect the active theme. Games can override defaults by redefining the CSS custom properties (e.g. `--game-success`) in their own `styles.css`.

## EventService - Feedback

Emit feedback during gameplay. Events are batched and sent to clients.

```typescript
// Toast notifications (all players)
await services.events.toast({ message: "Correct!", type: "success" });
await services.events.toast({ message: "Wrong answer", type: "error" });
// Only specific players (e.g. the actor)
await services.events.toast({
  message: "Your turn",
  type: "info",
  targetPlayerIds: [playerId],
});

// Attention animations on elements
await services.events.animate("score", "pulse"); // Score increased
await services.events.animate("lives", "shake"); // Lost a life

// Sound effects
await services.events.playSound("card-flip");

// Match log
await services.events.log("Player 1 played a card");
```

**Animation effects:** `shake`, `pulse`, `bounce`

**Toast types:** `success`, `error`, `info`

### Match Logs - Game History for Bots

Match logs record game events that bots use to understand what happened. Without logs, bots only see the current layout—they can't remember previous turns or what other players did.

**Core principle:** Log information that (1) isn't visible in the current layout and (2) helps the bot make better future decisions.

Ask: "If the bot only sees the current game state, what would it need to know from the past to play well?" That's what to log.

**When to log:**

- Hidden information was revealed (tile flipped, card played face-up then discarded)
- A guess or attempt failed (so bot doesn't repeat it)
- Another player took an action (bot can't see opponent's perspective)
- An outcome occurred that affects future decisions (attack damage, points scored)

**When NOT to log:**

- Information already visible in layout (board state, revealed cards)
- End-of-game events (no future decisions to inform)
- UI state changes (selection, hover) unless they reveal information

**Writing useful logs:**

| Do                                               | Don't                                |
| ------------------------------------------------ | ------------------------------------ |
| Include player ID: `P1 played 5♠`                | Omit who: `Played 5♠`                |
| Log what was revealed: `Flipped tile → 🐱`       | Log visible state                    |
| Log failures: `Tried X, Y, Z — incorrect`        | Skip failures (bot repeats mistakes) |
| Log outcomes: `Attacked enemy — 2hp remaining`   | Log only action without result       |
| Use `targetPlayerIds` (2nd arg) for private info | Broadcast private information to all |

**Examples:**

```typescript
// Include player ID in multiplayer
await services.events.log(`P${playerId} played ...`);
await services.events.log(`P${playerId} chose option X`);

// Log revealed hidden information
await services.events.log(`Revealed tile-3 → value`);
await services.events.log(`No match: tile-1 vs tile-2`);

// Log failed attempts so bot doesn't repeat
await services.events.log(`Tried: A, B, C, D — incorrect`);
await services.events.log(`Guessed "X" — invalid`);

// Log outcomes, not just actions
await services.events.log(`P${playerId} attacked target — 2hp remaining`);
await services.events.log(`P${playerId} moved piece to cell-2-3`);

// Restrict visibility for private information
await services.events.log(`Your selection: X`, [playerId]);
```

**Keep logs concise.** Short, factual messages. Logs are context for bot reasoning, not prose.

## LLMService - AI Integration

AI-powered game mechanics. Declare calls in manifest, invoke in phases.

```typescript
// In manifest
llm: {
  calls: {
    judgeAnswer: {
      description: "Check if answer is correct with typo tolerance",
      prompt: `Question: {{question}}
Correct: {{correct}}
Player said: {{answer}}

Is this correct or close enough?`,
      schema: z.object({
        correct: z.boolean(),
        reasoning: z.string(),
      }),
      tier: "fast",
    },
  },
}

// In phase
const result = await services.llm.call("judgeAnswer", {
  question: state.question,
  correct: state.answer,
  answer: playerAnswer,
});
```

**Tiers:**

- `fast` - Simple judging, yes/no, low latency
- `balanced` - Most tasks, good quality
- `smart` - Complex reasoning, creative evaluation

**Key patterns:**

- Batch multiple judgments in one call when possible
- Use `{{variable}}` for interpolation (objects become JSON)
- Define schema with zod for type-safe responses

### Demonstrations for Structural Entropy

Demonstrations are example outputs that teach the LLM diverse structural patterns. They're declared in the manifest and automatically sampled/injected by the LLM service.

**Why demonstrations matter**: Without them, LLMs collapse to repetitive patterns. Demonstrations break this bias.

**Manifest configuration**:

```typescript
llm: {
  calls: {
    generateContent: {
      prompt: `...Example outputs:\n{{demonstrations}}`,
      entropy: {
        demonstrations: {
          pool: "output-structures",  // Reference to pool below
          count: 3,                    // Sample 3 per generation
        },
      },
    },
  },
  demonstrations: {
    "output-structures": {
      description: "Diverse output structures",
      items: [
        "Example structure 1...",
        "Example structure 2...",
        // ... more examples
      ],
    },
  },
},
```

**How it works**: Each LLM call randomly samples `count` items from the pool and injects them into the prompt at `{{demonstrations}}`. The LLM service handles shuffling automatically.

### Creating Good Demonstrations

1. **Cover all structural patterns**: Include representatives of every valid output type or puzzle type. Think about what distinct "flavors" of puzzle this game could provide and enumerate them all.
2. **Balance the pool**: If one pattern appears 5x and another appears 1x, the LLM will bias toward the overrepresented pattern
3. **Show valid outputs**: Each demonstration should be a correctly-formatted example the LLM could produce
4. **Vary complexity**: Include both simple and complex examples
5. **Avoid content overlap**: Demonstrations teach structure, not content—don't include examples that might be copied verbatim
6. **Choose a good sample count** Be sure to pick an appropriate sample count, usually 3-5 is a sweet spot. Games with very finely configurable boards/puzzles work best with higher counts. If an LLM Call response schema includes an array of puzzles or a long list configurations, then consider a higher sample count (5-10+)

### Two Types of Entropy

Many games need both thematic and structural variety:

- **TopicService** provides **thematic entropy** - what the content is about
- **Demonstrations** provide **structural entropy** - how the content is structured

Both are needed. Topics alone don't prevent structural collapse. Demonstrations alone don't prevent thematic repetition.

### Client Side Loading

As a best practice, any action triggering an LLM call should show a `LoadingOverlay`. Without a loading indicator, the UI appears frozen.

`onAction` is atomic from the client's perspective. The client receives one state update after the entire handler completes — it never sees intermediate state changes within a handler. Use the **client-side `isSubmitting` pattern** — track loading in the Zustand store, not in server state:

**1. Zustand store** — add `isSubmitting`, reset in `sync()`:

```typescript
export const useMyStore = create<MyStore>((set) => ({
  state: INITIAL_STATE,
  isSubmitting: false,
  sync: (state, viewerId, isComplete) =>
    set({ state, viewerId, isComplete, isSubmitting: false }),
  setSubmitting: (value) => set({ isSubmitting: value }),
}));
```

**2. Set before dispatching:**

```tsx
const setSubmitting = useMyStore((s) => s.setSubmitting);

const handleClick = () => {
  setSubmitting(true);
  action("continue");
};
```

**3. Render the overlay:**

```tsx
<LoadingOverlay visible={isSubmitting} message="Generating your question..." />
```

**Example games:** survey-says, reddit-says

## ContentService - Game Content

Load pre-seeded content (level configurations, question banks, daily puzzles, card decks).

Each content row is uniquely identified by its `(contentType, key)` composite key. Without a `key`, there is one row per `contentType` (singleton). To store multiple items of the same `contentType`, give each a unique `key`.

**Reading content:**

- `get()` - Returns `null` if not found. Use when you have a fallback.
- `require()` - Throws error if not found. Use when content is mandatory.
- `list<T>(contentType)` - Returns all items of a type as `ContentItem<T>[]` with `{ key, value }`.

```typescript
// Singleton content
const deck = await services.content.require<CardDeck>("cards");

// Daily puzzle (keyed by date)
const today = await services.date.today();
const puzzle = await services.content.require<DailyPuzzle>("puzzle", today);

// Collection (keyed items) — e.g., question bank
const items = await services.content.list<Question>("questions");
const questions = items.map((i) => i.value);
const picked = await services.random.shuffle(questions);
```

**Writing content:**

- `set(contentType, data)` - Singleton write (no key).
- `setKeyed(contentType, key, data)` - Keyed write.

```typescript
await services.content.set("stats", { totalGames: 42 });
await services.content.setKeyed("dailySummary", today, { attempts: 10 });
```

Declare content types in manifest:

```typescript
content: {
  puzzle: {
    description: "Daily puzzle with question and hints",
    schema: z.object({
      question: z.string(),
      answer: z.string(),
      hints: z.array(z.string()),
    }),
  },
}
```

## PlayerContentService - Player Data

Per-player persistent data. Automatically scoped to current player.

```typescript
// Load player stats
const stats = await services.playerContent.get<PlayerStats>("stats");

// Save player progress
await services.playerContent.set("stats", {
  gamesPlayed: stats.gamesPlayed + 1,
  highScore: Math.max(state.score, stats.highScore)
});

// Delete save slot
await services.playerContent.delete("save", "slot1");
```

Declare in manifest:

```typescript
playerContent: {
  stats: {
    description: "Player statistics",
    schema: z.object({
      gamesPlayed: z.number(),
      highScore: z.number(),
    }),
  },
}
```

## DateService - Current Date

For daily games and date-based content.

```typescript
const today = await services.date.today(); // "2025-12-20"
const puzzle = await services.content.require("puzzle", today);
```

## RandomService - Seeded Randomness

Deterministic random for reproducible game sessions.

```typescript
const roll = await services.random.randomInt(1, 6); // 1-6 inclusive
const card = await services.random.randomChoice(deck); // Random element
const shuffled = await services.random.shuffle(cards); // Shuffled array
```

## EffectService - Reusable Abilities

Named, reusable state transformations for card abilities, turn modifiers, and similar mechanics.

**When to use effects:**

- Card-heavy games with reusable abilities (Dominion, Magic, Slay the Spire)
- Multiple cards share the same ability ("+2 cards" on 10+ different cards)
- Data-driven card design (cards reference effect IDs, not inline code)

**When to use inline logic instead:**

- Effect is unique to one card
- Effect is simple (1-2 lines)
- Game has few unique cards (<20)

```typescript
// Declare in runtime.effects
effects: {
  drawCards: {
    description: "Draw cards from deck",
    execute: (state, ctx) => {
      const count = ctx.count as number;
      const playerId = ctx.playerId as number;
      for (let i = 0; i < count; i++) {
        const card = state.deck.pop();
        if (card) state.hands.get(playerId)!.push(card);
      }
      return state;
    },
  },
}

// Execute in phase
state = await services.effects.execute("drawCards", state, {
  playerId,
  count: 3,
});
```

**Key principle:** Effects transform state. Phases route based on results.

Effects never return phase transitions—they just modify state. The phase that called the effect inspects the resulting state and decides where to go next.

## EmbeddingService - Semantic Similarity

Vector-based semantic similarity — faster and cheaper than LLM for "how close are these two texts in meaning?" questions.

**When to use embeddings:**

- **Ranked proximity feedback** — scoring and ordering guesses by closeness to a secret (hot-and-cold games like Semantle/Contexto)
- **Pairwise proximity checks against a single known word** — e.g. blocking clues that are too close to the target (Password)
- **Deduplication / clustering** — detecting whether submitted answers are too similar to each other

**When NOT to use embeddings:**

- Exact string matching (use `===`)
- Word validation (use `words.isValidWord`)
- **Binary accept/reject synonym matching** (e.g. Family Feud, trivia): use `llm.call` instead. Embeddings measure vector proximity, not synonymy — etymologically unrelated synonyms ("frank" vs "hotdog") score very low (0.22), and TP/FP score distributions overlap so badly that no threshold separates them reliably. The LLM handles directional rules ("poodle" → "dog" ✓, "dog" → "poodle" ✗) and cultural nuance that embeddings cannot.
- Judgment requiring reasoning or explanation (use `llm.call`)

**Similarity scores:** 0.9+ = near-identical, 0.7–0.9 = strongly related, 0.5–0.7 = loosely related, <0.5 = unrelated.

```typescript
// Rank all past guesses against the secret word (hot-and-cold mechanic)
const ranked = await services.embeddings.rankBySimilarity(
  state.secretWord,
  state.guesses.map((g) => g.word)
);
// ranked[0] = closest guess, ranked[last] = furthest

// Pairwise check: is this clue too close to the secret word? (Password)
const score = await services.embeddings.similarity(clue, state.secretWord);
if (score >= 0.82) {
  // Clue is too similar — reject it
}

// ❌ Don't use embeddings for Family Feud-style synonym matching:
// const match = await services.embeddings.mostSimilar(guess, answers);
// Use llm.call("judgeAnswer", { answers, guess }) instead.
```

**No manifest declaration needed.** Unlike `llm`, embeddings require no upfront configuration.

## ImageService - Fetch Random Photos

Fetch photos at runtime for games that need images (jigsaw puzzles, picture games, spot-the-difference, slider puzzles). For static pre-generated game art, use `Assets` instead.

```typescript
// Daily puzzle image (same seed = same image every time)
const today = await services.date.today();
const imageUrl = await services.images.getPhoto({ seed: today, width: 600, height: 600 });

// Random image (no seed = different each time)
const randomUrl = await services.images.getPhoto({ width: 800, height: 600 });

// With options
const url = await services.images.getPhoto({ seed: today, grayscale: true, blur: 3 });
```

**Options:**

- `seed` — Deterministic: same seed always returns the same photo. Use `services.date.today()` for daily images.
- `width` / `height` — Desired dimensions in pixels (default: 600)
- `grayscale` — Apply grayscale filter
- `blur` — Apply blur (1-10) (default: 0). Higher is more intense blurring

**No manifest declaration needed**, unlike pre-generated `Assets`.
