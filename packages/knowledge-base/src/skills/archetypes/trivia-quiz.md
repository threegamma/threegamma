---
slug: trivia-quiz
name: Trivia and quiz
triggers: [trivia, quiz, question and answer, knowledge game, pub quiz, quiz show, jeopardy, who wants to be a millionaire, family feud, survey says, multiple choice, true or false, general knowledge, category quiz, educational game, flashcards]
relatedSkills: [difficulty-escalation, resource-economy]
---

# Trivia and quiz

The user wants the thrill of knowing the answer — or the agony of almost knowing it. Players answer questions, compete on knowledge, and chase scores. Trivia Crack, pub quizzes, Jeopardy, Who Wants to Be a Millionaire, Family Feud. The substrate is always questions-and-answers, but the game structure around Q&A varies enormously — from solo speed runs to multiplayer party games with betting, elimination, and judged free-response.

## Reshape to the platform

Trivia maps naturally to turn-based play. Key reshape concerns:

- **LLM-generated questions have latency.** Never generate questions mid-gameplay. Batch-generate all questions during setup or between rounds. The player should never wait for a question to appear. This is critical enough that the spec must name the batching strategy.
- **"Buzzer" mechanics need reshaping.** True real-time buzzers don't compile. Reshape to timed simultaneous answers: all players answer within a window, fastest correct submission wins. Feels like a buzzer without requiring real-time sync.
- **Image questions work.** The platform supports AI-generated images. "Identify this," "what's different," "name this landmark" are viable. Audio is not supported.

## The core experience

The feeling is *testing yourself*. The player wants to prove what they know — to themselves in solo, to opponents in multiplayer. Each question is a micro-drama: recognition (I know this!), uncertainty (wait, is it...?), commitment (locking in the answer), and resolution (correct! or devastation).

The session rhythm alternates between confidence and doubt. Easy questions build momentum; hard questions create dramatic tension. Streaks feel great; streak-breakers feel devastating. The scoring system should amplify these emotional swings, not flatten them.

In multiplayer, a second layer appears: *relative performance*. It's not just whether you got it right, but whether you got it right faster than everyone else, or whether you're the only one who knew it.

## The structural decisions

1. **Answer format.** How the player responds:
   - **Multiple choice** — pick from N options (usually 4). Clean, unambiguous. The distractors (wrong options) are as important as the right answer — good distractors are plausible.
   - **True/false** — binary. Fast, low-friction, lower difficulty ceiling.
   - **Free-text input** — player types an answer. Requires fuzzy matching or LLM-judged validation. Handle spelling variants, case, common abbreviations.
   - **Ranked/ordered** — arrange items in correct order. Richer decision space than single-answer.
   - **Survey/popularity** — no objectively correct answer. Match what other people said (Family Feud). Requires pre-collected survey data or LLM-simulated popularity rankings.
   - **LLM-judged free response** — player writes a creative or subjective answer; LLM evaluates quality, relevance, or humor. For prompt-based games, not factual quizzes.

2. **Question sourcing.** Where questions come from:
   - **Content service (hand-authored)** — curated question bank keyed by category, difficulty, or topic. Highest quality, finite variety. Each question is structured: prompt, answer(s), distractors, category, difficulty tier.
   - **LLM-generated at setup** — batch-generate all questions during game setup. Infinite variety, variable quality. Use a topic from the topics service to seed variety. Cache in match state.
   - **Hybrid** — hand-authored for core content, LLM-generated for supplementary rounds or daily variety.
   - **Survey data** — for popularity-match games, answers are pre-collected rankings in the content service or LLM-simulated at setup.

3. **Scoring and stakes.** How correct answers translate to outcomes:
   - **Cumulative points** — each correct answer adds to score. Points may vary by difficulty, speed, or streak.
   - **Speed bonus** — faster answers score more. Requires a timed window per question.
   - **Streak multiplier** — consecutive correct answers multiply point value. Resets on wrong answer. Creates dramatic swings.
   - **Lifelines** — limited-use powers (50/50, skip, extra time). Creates a resource-management layer. Per `resource-economy`.
   - **Elimination** — wrong answers reduce lives. Last player standing wins.
   - **Wagering** — bet points before seeing the question. Correct wins the bet; wrong loses it. Risk/reward layer.
   - **Head-to-head** — same question, fastest correct answer wins the round.

4. **Category and difficulty control.** Whether the player has agency over what they face:
   - **Random** — questions drawn from a pool. No player choice.
   - **Category selection** — player chooses a category each round (Trivial Pursuit style). Adds strategy but requires broad question coverage.
   - **Difficulty tiers** — harder questions worth more. May advance automatically (adaptive) or by player choice. Per `difficulty-escalation`.

5. **Multiplayer structure** (if applicable):
   - **Simultaneous answer** — all players see the same question, answer independently within a timer.
   - **Speed race** — first correct submission wins the round's points.
   - **Hot seat** — one player answers while others watch, judge, or bet.
   - **Team-based** — teams alternate answering. Round-robin with team scoring.

## Composition

Often:
- `difficulty-escalation` — question difficulty tiers, adaptive difficulty, rising stakes
- `resource-economy` — lifelines as limited resources, wagering mechanics

Rarely:
- `hidden-information` — answers are hidden until revealed, but this is inherent to Q&A and doesn't usually need the full hidden-info design framework
- `time-abstraction` — trivia is typically atemporal

## Defaults

- **Solo or multiplayer.** Both work naturally. Solo competes on leaderboard. Multiplayer is live competitive.
- **Daily play style is the natural fit** for curated content (same questions for all players, compete on score). Standard for LLM-generated variety.
- **High-score leaderboard** for solo. Win/loss for head-to-head multiplayer.
- **Single session.** One round of N questions, not a persistent progression.

## Common over-asks

- **"Thousands of questions."** For content-service-sourced games, 50–200 well-curated questions per category is plenty. For LLM-sourced, constrain topic and difficulty in the prompt for quality control.
- **"Real-time buzzer."** Reshape to timed simultaneous answers with a speed bonus for fastest correct response.
- **"Adaptive difficulty."** Viable — track accuracy and adjust question tier. Spec the tier system and the adaptation rule.
- **"Audio questions."** Not supported. Reshape to text-based or image-based alternatives.
- **"Player-submitted questions."** Not supported within a single match. Could work as a two-phase game: submission round → answer round with LLM validation.

## What to spec

- The answer format (multiple choice, free-text, LLM-judged, survey, ordered)
- The question sourcing strategy (content service, LLM-generated, hybrid) with schema details
- For multiple choice: how many options, how distractors are generated or authored
- For free-text: validation mode (exact, fuzzy, LLM-judged) and tolerance for variants
- For LLM-judged: what the LLM evaluates and the scoring rubric
- The question count per session and pacing
- The scoring formula: base points, speed bonus, streak multiplier, difficulty scaling
- The timer model: how long per question, what happens on timeout
- Categories: whether the game has them and whether the player chooses
- Lifelines or power-ups: what they do, how many per game
- For multiplayer: turn structure (simultaneous, sequential, buzzer-style)
- The LLM batching strategy: when questions are generated and where they're cached
- The end condition: fixed question count, score target, elimination, time limit

## Pitfalls

- **LLM questions mid-gameplay.** Generating a question while the player waits destroys pacing. Batch everything at setup.
- **Distractors too easy.** If the wrong answers in multiple choice are obviously wrong, the question tests recognition not knowledge. Good distractors are plausible — wrong but close.
- **No score differentiation.** If all questions are worth the same amount regardless of difficulty, there's no incentive to take on harder questions. Scale rewards with difficulty.
- **Flat pacing.** If all questions are the same difficulty throughout, there's no arc. Ramp difficulty, or alternate easy and hard to create a rhythm.
- **Daily trivia without a shared seed.** If daily mode generates different questions per player, it's not really a shared daily challenge. Use date-keyed content or deterministic topic selection.
