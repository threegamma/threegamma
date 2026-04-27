---
slug: time-abstraction
name: Time abstraction (turn = minute / day / month)
triggers: [time skip, passage of time, days pass, overnight, calendar, seasons, turn equals day, between turns, idle simulation]
relatedSkills: [autonomous-behavior, long-term-progression]
---

# Time abstraction

The platform is discrete-tick only — no continuous simulation. When the design wants "time passing" (overnight, a week later, a season passes), you are choosing how much in-world time each turn or session represents, and what happens in that gap.

## The decision

Pick one unit for a turn and stick with it. Common scales:

- **Move-scale** (a turn is "my action") — chess, card plays, puzzle guesses. No in-world time concept. Most games.
- **Short narrative** (a turn is a minute or an hour) — exploration rooms, tactical skirmishes, shift-based shop days.
- **Coarse narrative** (a turn is a day) — trading voyages, survival runs, farm simulations, dating sim weeks.
- **Long arc** (a turn is a week / month / season / year) — tycoon growth, city building, breeding programs.

The scale decides how much happens between turns. Longer units mean more autonomous change to account for and communicate; shorter units mean less.

## Implications

- **In-world clock belongs in the UI** whenever the scale is meaningful. Player should always know "what day is it" without thinking. Put it in the header.
- **Don't mix scales.** A turn-is-a-day game should not narrate "at 3pm the raccoon appeared" — either make it a minute-scale game, or bucket events into "morning / afternoon / evening" flavor inside one day.
- **Time is usually a budget.** A 30-day voyage, a 4-season arc, a 10-turn extraction — scarcity of turns creates the tension. Tell the player how many they have.
- **Time only advances on player action.** There is no server tick between sessions. If the game should reward "coming back the next day," compute elapsed time on session open via the date service and apply the delta then, not incrementally.
- **On reopen, the player needs a recap.** When a session-boundary passes (real days elapsed since last open, or a turn advanced a week), summarize what happened. Silent state changes feel broken — see also `autonomous-behavior`.

## Pitfalls

- Over-compressing: chose days as the unit but nothing actually differs between day 1 and day 2 → pick a larger unit or pack more into each tick.
- Over-expanding: chose months but the player can't track what changed → shrink the unit or compress the recap.
- "Real-time" asks: a user says "while I'm away" — reshape to "when you return, here's what happened since you left."
- Ambiguous turn unit: the spec says "turn" without saying what a turn represents in-world. Always name it.
