---
slug: life-sim-branching
name: Life sim and branching narrative
triggers: [life sim, life simulator, branching narrative, choice-based, visual novel, interactive fiction, stat-based choices, Oregon Trail, career sim, dating sim, choose your own adventure, role-playing choices, story-driven, text adventure, narrative rpg]
relatedSkills: [time-abstraction, resource-economy, difficulty-escalation, hidden-information, long-term-progression]
---

# Life sim and branching narrative

The user wants to live a life or inhabit a story by making choices. Each choice shifts stats, opens or closes paths, and shapes how the story ends. Oregon Trail, Reigns, Long Live the Queen, Choice of Games, visual novels, career sims, dating sims. The player is the protagonist — agency over a personal arc is the point.

## Reshape to the platform

These games are naturally turn-based and map cleanly. The main reshape concerns:

- **No spatial navigation.** The user may imagine walking between locations. Reshape to location-as-choice: each turn, the player picks where to go from a list, each with its own event pool.
- **No continuous time.** "A day passes" is a turn boundary, not a clock. See `time-abstraction`.
- **LLM-generated events have latency.** Batch event generation at setup or between chapters, not mid-turn. The player should never wait for a story beat to appear.

## The core experience

The feeling is *authorship of a personal story*. The player is not solving a puzzle or optimizing a system — they're shaping who their character becomes. A good life sim makes the player feel like their path was genuinely their own, not a guided tour through pre-determined content.

The tension is the tension of commitment. Every choice that opens a door closes another. Pursuing a career costs relationship time. Investing in strength means neglecting charm. The player can't have everything, and the constraints are what make the choices feel real.

The satisfaction comes at the ending. Multiple endings are the payoff for the whole system — they validate that the player's choices mattered. A life sim with one ending is a story; a life sim with many endings is a game.

## The structural decisions

1. **Time structure.** How the narrative advances:
   - **Event-driven** — one event per turn, no in-world clock. Visual novels, choice games. Simple, focuses on narrative.
   - **Calendar-driven** — each turn is a named time unit (a day, a month, a season). Creates a temporal budget — the player has N turns to reach their goals. See `time-abstraction`.
   - **Chapter/act structure** — the narrative is divided into named phases with distinct themes and available choices. Provides pacing control.

2. **Stat system.** What the player accumulates:
   - **Visible stats** — numeric values the player tracks and builds deliberately (Strength, Charisma, Knowledge). Player plans around them.
   - **Hidden stats** — tracked internally, never shown as numbers. The player infers standing from narrative feedback. More immersive, harder to design.
   - **Mixed** — some stats visible (health, money), some hidden (morality, faction standing). Common and effective.
   - Three to six stats is the sweet spot. Fewer and choices don't trade off meaningfully. More and the player can't track consequences.

3. **Relationship system.** Whether the game tracks connections to named characters:
   - **No relationships** — pure stat-driven choices. Simpler.
   - **Bond scores** — each named character has a numeric affinity. Choices that please one may displease another.
   - **Relationship states** — discrete states (stranger → friend → ally / rival → enemy). Transitions unlock new events.
   - Five to eight named characters is manageable. Each needs a distinct personality and mechanical role.

4. **Failure and endings.** What happens when things go wrong:
   - **No fail state** — the story always continues; choices shape the quality of the ending.
   - **Soft failure** — bad outcomes accumulate but the game only ends at the narrative endpoint. The ending reflects the damage.
   - **Hard failure** — certain stat thresholds end the game early (death, exile, firing). Creates tension but needs warning so the player doesn't feel blindsided.
   - **Multiple endings** — the standard for this archetype. Spec each ending's name and trigger criteria.

5. **Content sourcing.** Where events and choices come from:
   - **Content service** — hand-authored event banks keyed by time period or chapter. Best for narrative quality.
   - **LLM-generated** — events generated dynamically based on current stats. Infinite variety, less coherence. Works for lighter tones.
   - **Hybrid** — key story beats hand-authored; filler events LLM-generated. Good balance.

## Composition

Almost always:
- `time-abstraction` — calendar-driven sims need the tick-unit discipline

Often:
- `resource-economy` — money, health, or other spendable resources that constrain choices
- `long-term-progression` — career advancement, skill building, relationship milestones
- `hidden-information` — hidden stats, concealed relationship consequences, unrevealed ending criteria

Rarely:
- `difficulty-escalation` — life sims don't always get harder, but some use rising stakes (higher-level jobs have higher consequences, late-game choices are more dramatic)

## Defaults

- **Solo.** The player is the protagonist.
- **Single session** for short-form (20–50 events). **Persistent across sessions** via playerContent for long-form sims spanning in-world weeks or months.
- **Standard play style.** Daily variants don't fit — each playthrough is personal.
- **Win/loss or high-score leaderboard** depending on whether a composite score (fulfillment, legacy) is appropriate.

## Common over-asks

- **"Open-world exploration."** Reshape to location-as-choice: a list of available locations each turn with their own event pools.
- **"Hundreds of branching paths."** True branching is exponential in content cost. Use a trunk-and-branch model: shared narrative spine with stat-gated variations. Endings diverge; middles mostly converge.
- **"Real-time relationship simulation."** Reshape to turn-based: each interaction is a choice that shifts a bond score.
- **"Procedurally generated life."** LLM events provide variety, but key beats — character introductions, career milestones, relationship turning points, endings — should be hand-authored for coherence.
- **"Multiplayer life sim."** Inherently solo. Push back unless the user has a specific vision for player interaction.

## What to spec

- The time structure (event-driven, calendar, chapter-based) and total length of a playthrough
- The stat list: names, starting values, caps, what each stat represents in the fiction
- Whether stats are visible or hidden to the player
- The relationship system (if any): named characters, starting states, what shifts affinity
- The choice structure: how many choices per event, what determines availability (stat gates, relationship gates, prior choice gates)
- The failure model: soft, hard, or none
- The ending list: each ending's name, trigger criteria, and narrative tone
- The content strategy: hand-authored, LLM-generated, or hybrid
- The event bank structure: how events are keyed (by time period, chapter, stat range, random from pool)
- Locked choice visibility: whether stat-gated choices the player can't pick are shown (with requirements) or hidden entirely

## Pitfalls

- **Choices without consequences.** If two options lead to the same outcome, the player learns that choices don't matter. Every choice should shift at least one stat or gate a future event.
- **Invisible stat effects.** When a choice changes a stat, the player needs to see the effect — a bar moving, a toast, a narrative sentence acknowledging the shift. Silent stat changes feel broken.
- **Single viable path.** If one stat-investment strategy dominates (always max Charisma), the game collapses to a guide-following exercise. Ensure different stat profiles unlock different — but equally interesting — paths.
- **Content starvation.** Calendar-driven sims with too few events per time period repeat quickly. The event bank needs enough variety that the player doesn't see the same event twice in a playthrough.
- **Endings that ignore choices.** The ending must reflect the player's actual path. An ending that fires regardless of stats, or that hinges on a single final choice, wastes the whole stat-building arc.
