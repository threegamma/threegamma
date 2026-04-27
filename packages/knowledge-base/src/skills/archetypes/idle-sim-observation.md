---
slug: idle-sim-observation
name: Idle sim / observation pet
triggers: [idle game, observation pet, tamagotchi, terrarium, aquarium, farm sim, zoo, critter collection, ant farm, ranch, pet simulator, watch it grow, cozy sim]
relatedSkills: [time-abstraction, autonomous-behavior, long-term-progression, resource-economy, hidden-information]
---

# Idle sim / observation pet

The user wants "I tend this thing and it does its own thing." Spider terrarium, pig ranch, ant farm, zoo, fish tank, garden. The player is a caretaker or observer, not a protagonist. Satisfaction comes from watching change accumulate — a colony growing, a creature evolving, a garden blooming — not from moment-to-moment challenge.

## Reshape to the platform

The aspirational version is continuous — things happen "while you're away," creatures wander freely, plants grow in real time. The platform has no server-side loop. The reshape:

- **Turn = a chunk of in-world time** (a day, a season, a feeding cycle). See `time-abstraction`.
- **"Autonomous" = computed on open.** When the player returns, the game advances ticks based on real elapsed time (or a fixed per-session number), applies all deterministic and stochastic changes at once, and presents a recap.
- **Interaction is low-frequency, high-impact.** Each session the player makes a handful of decisions (feed, breed, sell, expand) and watches consequences ripple through the next tick. Don't design tight tap-tap loops.
- **No fail state, or a slow-burn one.** Neglect shrinks your world rather than ending it abruptly. Game-over energy is wrong for this archetype.

## The core experience

The feeling is *parental pride*. The player didn't directly cause the interesting thing — their pig bred a rare trait, their spider spun an unusual web, their garden survived a drought — but they created the conditions for it. The pleasure is in the surprise of what the system produces, not in the precision of the player's input.

The rhythm is slow and accretive. Each session deposits a thin layer of change. Over many sessions, the layers compound into something the player built without ever controlling directly. The game should feel like tending a living thing — not optimizing a spreadsheet.

The tension, when it exists, comes from scarcity and entropy. Food runs low. A creature gets sick. A drought threatens the garden. These are gentle pressures that motivate the player's few decisions per session without creating urgency or stress.

## The structural decisions

1. **What does the player actually do each session?** List the verbs. If one of them is "wait," the design is broken. Common action sets: feed, breed, sell, expand, rearrange, harvest, treat illness, assign tasks.

2. **What's the satisfying long-term goal?** A full collection, a legendary breed, a prestige building, a self-sustaining ecosystem, a score threshold. Name it — this is what keeps the player coming back across sessions.

3. **What's the short-term tension?** Something must feel at-risk or in-motion within a single session, or the game is flat. Food running out, a pregnancy landing this tick, a market window closing, a creature getting sick.

4. **What changes observably on the primary surface?** A number on a stat sheet doesn't count — the terrarium should *look* different. The pig should be visibly fatter. The garden should have more plants. The colony should have more tunnels. Observable change is the reward loop.

5. **What recap does the player see on reopen?** When the player returns after real time has passed, they need a summary of what happened. Write an example line: "Rosie had a litter. Bean lost 1kg. You earned 40 coins." Silent state changes feel broken.

## Composition

Almost always:
- `time-abstraction` — the tick unit drives the whole design
- `autonomous-behavior` — the lifeblood; without it this genre is a spreadsheet
- `long-term-progression` — always present (bigger, rarer, more efficient); often breeding-shaped for critter games

Often:
- `resource-economy` — feed costs, currency loops, debt states if mismanaged
- `hidden-information` — in genetics games especially, trait heritability and carrier traits are the core puzzle

## Defaults

- **Solo.** Push back hard on "multiplayer" unless the user is specific about what interaction they want.
- **Persistent across sessions.** Use the playerContent service. The whole point of the genre is the save growing over time.
- **Standard play style, not daily.** A daily-seeded variant can layer on top (today's rare visitor) but the spine is persistent.
- **Leaderboards are optional** and usually high-score (biggest, rarest, most). If the game isn't about maxing a visible metric, skip the leaderboard entirely.
- **No rounds.** A session is a single open: check on things, make decisions, advance a tick or two, leave.

## Common over-asks

- **"I want real-time simulation."** Reshape to "on reopen, here's what happened since you left." Store last-tick timestamp; compute delta on open using the date service.
- **"I want to share my zoo with friends."** Platform has no social features. Offer a leaderboard (if a score fits) or drop the ask.
- **"I want thousands of critters."** Cap at a manageable number of named individuals with distinct personality/stats. Lifelike-ness comes from specificity, not scale.
- **"I want the critters to do anything."** Decompose into state axes (what can change about an entity) and the event table (what specific things happen each tick). Unstructured "anything" does not compile.
- **"I want idle income."** Fine, but compute on reopen from elapsed time with a soft cap so the player can't leave for a month and return rich. Spec the cap.

## What to spec

- The entity types: what the player tends (creatures, plants, buildings, etc.) and their per-entity stats
- The tick cadence: what one in-world time unit represents and how many ticks per session
- The player's action set: every verb available each session, with costs and effects
- The autonomous behavior rules: what changes deterministically each tick, what changes stochastically, what flavor events are eligible
- The recap surface: what the player sees on reopen, with an example
- The long-term goal: what the player is working toward across sessions
- The short-term tension: what creates urgency within a single session
- The observable surface change: how the primary display evolves as the game progresses
- The resource loop (if any): what's earned, what's spent, what creates scarcity
- The persistence model: what's saved to playerContent and what resets

## Pitfalls

- **No observable change.** If stats move but nothing looks different, the game feels dead. Every meaningful delta should be visible somehow.
- **Everything drifts equally.** If every stat decays each tick, nothing stands out. Some changes should be rare and emphasized.
- **No agency handle.** The player needs to feel their inputs mattered this tick. If feed + breed + sell are the only controls and none of them visibly changed the outcome, the sim feels like wallpaper.
- **Cast too big.** A handful of named entities with distinct personas beats a large number of interchangeable ones.
- **LLM in the hot path.** Never call the LLM service inside a player tap. Batch flavor text generation at setup or tick boundaries.
