import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import {
  type BattleAction,
  CLASS_DATA,
  type KnowledgeKeepersClientState,
  KnowledgeKeepersState,
} from "./state";

const knowledgeKeepersGame: Game<KnowledgeKeepersState, BattleAction, KnowledgeKeepersClientState> =
  {
    manifest: {
      name: "Knowledge Keepers",
      minPlayers: 1,
      maxPlayers: 1,
      leaderboardMode: "high_score",
      playStyle: "standard",
      description: {
        overview:
          "Battle mythical Keepers of Knowledge in this trivia RPG! Answer questions to deal damage, but beware — wrong answers hurt!",
        goal: "Defeat all seven Knowledge Keepers to prove your wisdom.",
        gameplay: [
          "Face monsters from different trivia categories (sports, entertainment, science, etc.)",
          "Answer correctly to deal damage — faster answers trigger CRITICAL HITS!",
          "Build combos with consecutive correct answers for bonus damage.",
          "Choose a class with unique strengths and weaknesses.",
          "Earn XP to unlock new courses and buy power-ups!",
        ],
        end: "Win by defeating all Keepers, or fall when your HP reaches zero.",
      },
      assets: {
        sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_POINTS],
        images: {
          "monster-imp": {
            description:
              "A mischievous tutorial imp with glowing eyes and a playful grin, floating with tiny wings",
          },
          "monster-golem": {
            description:
              "A massive stone golem wearing football shoulder pads and a helmet, cracking knuckles",
          },
          "monster-specter": {
            description:
              "A ghostly figure made of old film reels and TV static, with glowing screen eyes",
          },
          "monster-meme": {
            description:
              "A chaotic creature made of viral images and emoji, constantly shifting form",
          },
          "monster-phantom": {
            description:
              "A spectral scientist in a lab coat, holding bubbling beakers, surrounded by equations",
          },
          "monster-wraith": {
            description:
              "An ancient wraith draped in historical artifacts, scrolls floating around it",
          },
          "monster-titan": {
            description:
              "A colossal titan with continents forming its rocky body, mountains as shoulders",
          },
          "monster-omniscient": {
            description:
              "An ethereal all-knowing entity with multiple glowing eyes, surrounded by floating symbols of all knowledge",
          },
          "class-warrior": {
            description: "A muscular warrior icon with sword and shield, red color scheme",
          },
          "class-paladin": {
            description:
              "A holy paladin icon with golden armor and healing aura, gold color scheme",
          },
          "class-mage": {
            description: "A mystical mage icon with staff and arcane symbols, purple color scheme",
          },
          "class-rogue": {
            description: "A swift rogue icon with daggers and shadows, green color scheme",
          },
          "sticker-dragon": {
            description:
              "A wise dragon holding a glowing book of knowledge, ready to quiz challengers",
          },
          "sticker-scroll": {
            description: "A magical scroll unfurling with trivia categories floating around it",
          },
        },
      },
      playerContent: {
        progress: {
          description: "Player XP, unlocks, and statistics",
          schema: z.object({
            xp: z.number(),
            totalXpEarned: z.number(),
            gamesPlayed: z.number(),
            gamesWon: z.number(),
            highestCombo: z.number(),
            monstersDefeated: z.number(),
            unlockedCourses: z.array(z.string()),
            consumables: z.object({
              extraLife: z.number(),
              critBoost: z.number(),
              comboShield: z.number(),
              xpBoost: z.number(),
            }),
          }),
        },
      },
      llm: {
        calls: {
          generateQuestion: {
            description: "Generate a trivia question for the given category",
            progressMessage: "Summoning a question...",
            prompt: `DIFFICULTY: {{difficulty}}
{{#if difficultyInstructions}}
{{difficultyInstructions}}
{{/if}}

**CATEGORY: {{category}}**
{{#if subcategory}}
**SPECIFIC TOPIC: {{subcategory}}**

Generate a trivia question EXCLUSIVELY about {{subcategory}}.

**STRICT RULES - FOLLOW EXACTLY:**
1. The question MUST be about {{subcategory}} and NOTHING else
2. Do NOT ask about any other sport, topic, or subject
3. If subcategory mentions "football" or "NFL", ask ONLY about American football
4. If subcategory mentions "basketball" or "NBA", ask ONLY about basketball
5. If subcategory mentions "baseball" or "MLB", ask ONLY about baseball
6. IGNORE the general category "{{category}}" - only use the subcategory

Example: If subcategory is "American football (NFL and college football)", valid topics include:
- NFL teams, players, Super Bowls, coaches
- College football teams, Heisman Trophy, bowl games
- Football rules, positions, plays
INVALID: Basketball, baseball, soccer, hockey, golf, or any other sport
{{else}}
**YOU MUST GENERATE A QUESTION ABOUT: {{category}}**

THIS IS MANDATORY - The question MUST be about {{category}} and NOTHING ELSE.

{{#if category}}
{{#equals category "sports"}}
SPORTS ONLY: Ask about athletic competitions, teams, players, leagues, games, championships, records, rules.
DO NOT ask about: movies, TV, music, science, history, geography, or any non-sports topic.
{{/equals}}
{{#equals category "entertainment"}}
ENTERTAINMENT ONLY: Ask about movies, TV shows, music, albums, artists, actors, directors, streaming shows, awards (Oscars, Grammys, Emmys).
DO NOT ask about: sports, science, history, geography, or any non-entertainment topic.
{{/equals}}
{{#equals category "pop-culture"}}
POP CULTURE ONLY: Ask about viral trends, memes, social media, internet culture, video games, celebrities, recent cultural phenomena.
DO NOT ask about: traditional sports leagues, hard science, ancient history, or geography.
{{/equals}}
{{#equals category "science"}}
SCIENCE ONLY: Ask about biology, chemistry, physics, space, astronomy, inventions, scientists, scientific discoveries.
DO NOT ask about: sports, entertainment, pop culture, or general history.
{{/equals}}
{{#equals category "history"}}
HISTORY ONLY: Ask about historical events, historical figures, wars, civilizations, treaties, dates, eras.
DO NOT ask about: sports, entertainment, pop culture, or science.
{{/equals}}
{{#equals category "geography"}}
GEOGRAPHY ONLY: Ask about countries, capitals, rivers, mountains, continents, landmarks, borders, climates, populations.
DO NOT ask about: sports, entertainment, pop culture, science, or history.
{{/equals}}
{{/if}}
{{/if}}

{{#if previousQuestions}}
**ABSOLUTELY NO REPEAT QUESTIONS - THIS IS MANDATORY:**
The following questions have ALREADY been asked this game. You MUST NOT ask anything similar:
{{previousQuestions}}

STRICT REQUIREMENTS:
1. Ask about a COMPLETELY DIFFERENT topic, person, event, or fact
2. Use a DIFFERENT question format/structure
3. Do NOT rephrase, reword, or ask variants of any previous question
4. Do NOT ask about the same person, team, movie, song, or subject matter
5. If a previous question asked about "Who won X", do NOT ask "Who won Y" - use a different format entirely
6. Choose a subject that has NOT been mentioned in ANY previous question
7. FAILURE TO FOLLOW THESE RULES WILL RESULT IN REJECTION
{{/if}}

**QUESTION VARIETY - CRITICAL:**
DO NOT keep asking the same type of question! Vary the question FORMAT and TOPIC each time.

AVOID repetitive patterns like:
- "Who won [award/championship] in [year]?" over and over
- "Who was the first person to..." repeatedly
- "What year did..." for every question
- Only asking about winners, champions, or "firsts"
- "Who directed/starred in..." for every movie question
- "What is the capital of..." for every geography question

MIX UP question types based on category:

**FOR SPORTS:**
- RULES & GAMEPLAY: "How many players...", "What is the penalty for...", "How long is a quarter/period..."
- STATISTICS & RECORDS: "What is the record for...", "How many career points/goals did..."
- NICKNAMES & CULTURE: "What team is nicknamed...", "What is the term for..."
- VENUES & LOCATIONS: "What stadium hosts...", "Where do the [team] play..."
- PEOPLE (varied): coaches, owners, commentators, referees—not just star players
- HISTORY & ORIGINS: "When was [league] founded?", "What was the original name of..."
- TEAMS & RIVALRIES: "What division are the [team] in?", "Who are the [team]'s biggest rivals?"
- DRAFT & TRADES: "Who was the #1 pick in...", "What team drafted..."
DO NOT ask about field/court dimensions, ball weights, or equipment measurements.

**FOR ENTERTAINMENT (movies, TV, music):**
- PLOT & CHARACTERS: "What character said...", "In [movie], what happens when..."
- BEHIND THE SCENES: "Who composed the score for...", "What was the budget of..."
- CAST & CREW: directors, producers, writers, composers—not just lead actors
- BOX OFFICE & RATINGS: "Which film grossed more...", "How many seasons did..."
- AWARDS (varied): nominations, losses, ties, records—not just "who won"
- QUOTES & CATCHPHRASES: "What movie features the line...", "Who said..."
- PRODUCTION: "Where was [movie/show] filmed?", "What year was it released?"
- MUSIC SPECIFICS: album names, song lyrics, band members, record labels, chart positions

**FOR SCIENCE:**
- PROCESSES & MECHANISMS: "How does [process] work?", "What causes..."
- MEASUREMENTS & QUANTITIES: "What is the atomic number of...", "How fast does..."
- DISCOVERIES & INVENTIONS: "Who discovered...", "What was invented in..."
- TERMINOLOGY: "What is the scientific term for...", "What does [term] mean?"
- COMPARISONS: "Which is larger/faster/heavier...", "What's the difference between..."
- APPLICATIONS: "What is [element/compound] used for?", "How is [technology] applied..."
- BIOLOGY: anatomy, species, ecosystems, genetics
- PHYSICS & CHEMISTRY: formulas, reactions, laws, properties

**FOR HISTORY:**
- CAUSES & EFFECTS: "What led to...", "What was the result of..."
- DATES (varied): not just "what year" but also "what century", "before or after..."
- PEOPLE (varied): generals, inventors, writers, explorers—not just kings and presidents
- ARTIFACTS & DOCUMENTS: "What document established...", "What treaty ended..."
- DAILY LIFE: "What did people in [era] eat/wear/use...", "How did [culture] celebrate..."
- GEOGRAPHY OF HISTORY: "Where did [battle/event] take place?", "What city was capital of..."
- COMPARISONS: "Which came first...", "Who ruled longer..."

**FOR GEOGRAPHY:**
- PHYSICAL FEATURES: rivers, mountains, deserts, oceans—not just capitals
- BORDERS & NEIGHBORS: "What countries border...", "What sea separates..."
- CLIMATE & ENVIRONMENT: "What type of climate does...", "What natural resource is..."
- CULTURE & DEMOGRAPHICS: "What language is spoken in...", "What is the population of..."
- LANDMARKS: "Where is [monument] located?", "What is the tallest building in..."
- COMPARISONS: "Which is larger...", "Which river is longer..."
- ECONOMY & INDUSTRY: "What is [country] known for producing...", "What is the main export of..."

For each question, pick a DIFFERENT format than the previous questions.

CATEGORY GUIDELINES:
- "entertainment": Focus on movies, TV shows, music artists, albums, streaming shows, celebrities, awards shows (Oscars, Grammys). NOT theater, opera, classical music, or orchestra.
- "pop-culture": Focus on memes, viral trends, social media, internet culture, video games, recent phenomena.
- "sports": Focus on popular sports like football, basketball, baseball, soccer. Include players, teams, records, rules, history, equipment, venues, and culture.
- "science": Focus on biology, chemistry, physics, space, inventions, and famous scientists.
- "history": Focus on major historical events, famous figures, wars, civilizations, and dates.
- "geography": Focus on countries, capitals, landmarks, rivers, mountains, and world facts.

RULES QUESTIONS - IMPORTANT:
When asking about rules, regulations, or gameplay mechanics that differ between professional and amateur/college levels, you MUST specify which league or level in the question. For example:
- "In the NBA, how many personal fouls..." (NOT just "In basketball...")
- "In college basketball (NCAA), how many fouls..."
- "In the NFL, how many timeouts..."
- "In college football, how long is each quarter..."
This applies to sports, but also to any topic where rules/standards vary by organization or level.

**ACCURACY IS CRITICAL - VERIFY YOUR ANSWER:**
Before finalizing, double-check that your designated correct answer is actually correct.

COMMON MISTAKES TO AVOID:
- Sports penalties: NFL holding = 10 yards (NOT 15). Pass interference can be spot of foul or 15 yards depending on league.
- Basketball fouls: NBA = 6 fouls to foul out, college = 5 fouls. Shot clock: NBA = 24 seconds, college = 30 seconds.
- Historical dates: Verify exact years. Don't confuse similar events.
- Scientific facts: Double-check measurements, atomic numbers, distances.
- Awards: Verify who actually won, not who was nominated.
- Records: Confirm current record holders - records get broken.

If you're not 100% certain of a fact, choose a different question topic that you ARE certain about.
Do NOT guess at specific numbers, dates, or statistics.

Create a question with exactly 4 answer options. Make the question challenging but fair.
The options should all be plausible, with one clearly correct answer.
Mix up where the correct answer appears (not always first or last).

Return the question, all 4 options, and the index (0-3) of the correct answer.`,
            schema: z.object({
              question: z.string(),
              options: z.array(z.string()).length(4),
              correctIndex: z.number().min(0).max(3),
            }),
            tier: "fast",
            temperature: 0.8,
          },
        },
      },
    },

    runtime: {
      phases,
      initialPhase: "start",

      setup: async (services, players) => {
        const state = new KnowledgeKeepersState();
        state.players = players;
        state.playerHp = 100;
        state.playerMaxHp = 100;
        state.baseDamage = 10;

        // Load player progress
        const progress = await services.playerContent.get<typeof state.progress>("progress");
        if (progress) {
          state.progress = progress;
        }

        return state;
      },

      clientState: (state, _viewerId, _isComplete): KnowledgeKeepersClientState => {
        return {
          // Progress
          xp: state.progress.xp,
          totalXpEarned: state.progress.totalXpEarned,
          unlockedCourses: state.progress.unlockedCourses,
          consumables: state.progress.consumables,

          // Course and difficulty
          selectedCourse: state.selectedCourse,
          selectedDifficulty: state.selectedDifficulty,

          // Run consumables
          hasExtraLife: state.hasExtraLife,
          extraLifeUsed: state.extraLifeUsed,
          hasCritBoost: state.hasCritBoost,
          hasComboShield: state.hasComboShield,
          comboShieldUsed: state.comboShieldUsed,
          hasXpBoost: state.hasXpBoost,
          xpEarnedThisRun: state.xpEarnedThisRun,

          playerHp: state.playerHp,
          playerMaxHp: state.playerMaxHp,
          playerClass: state.playerClass,
          classInfo: state.playerClass ? CLASS_DATA[state.playerClass] : null,
          combo: state.combo,
          monstersDefeated: state.monstersDefeated,

          monster: state.currentMonster
            ? {
                name: state.currentMonster.name,
                category: state.currentMonster.category,
                hp: state.currentMonster.hp,
                maxHp: state.currentMonster.maxHp,
              }
            : null,

          // Ability
          abilityUsesRemaining: state.abilityUsesRemaining,
          battleCryActive: state.battleCryActive,
          smokeBombActive: state.smokeBombActive,
          eliminatedOptionIndices: state.eliminatedOptionIndices,

          question: state.currentQuestion?.question ?? null,
          options: state.currentQuestion?.options ?? null,
          questionStartedAt: state.questionStartedAt,

          lastAnswerCorrect: state.lastAnswerCorrect,
          lastDamageResult: state.lastDamageResult,
          playerDamageTaken: state.playerDamageTaken,
          // Only reveal correct answer after the player has answered
          correctAnswerIndex:
            state.lastAnswerCorrect !== null ? (state.currentQuestion?.correctIndex ?? null) : null,

          // Achievements
          achievements: state.progress.achievements,
          newAchievements: [], // Will be populated during run

          showTutorialChoice: state.showTutorialChoice,
          showCourseSelection: state.showCourseSelection,
          showDifficultySelection: state.showDifficultySelection,
          showClassSelection: state.showClassSelection,
          showShop: state.showShop,
          showHowToPlay: state.showHowToPlay,
          showAchievements: state.showAchievements,
          showRevivePrompt: state.showRevivePrompt,
          inTutorial: state.inTutorial,
          gameOver: state.gameOver,
          victory: state.victory,
        };
      },

      onResign: async (services, state, _playerId) => {
        // Save progress on resign
        await saveProgress(services, state);

        return {
          state,
          complete: true,
          results: [
            {
              playerId: state.players[0].id,
              outcome: "quit",
              score: state.monstersDefeated * 100 + state.xpEarnedThisRun,
            },
          ],
        };
      },
    },
  };

// Helper to save progress
async function saveProgress(
  services: Parameters<NonNullable<typeof knowledgeKeepersGame.runtime.onResign>>[0],
  state: KnowledgeKeepersState,
) {
  await services.playerContent.set("progress", state.progress);
}

export default knowledgeKeepersGame;
