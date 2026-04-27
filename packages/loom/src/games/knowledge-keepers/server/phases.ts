import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import {
  type AchievementId,
  type BattleAction,
  CLASS_DATA,
  COURSES,
  type CourseId,
  type DamageResult,
  DIFFICULTY_DATA,
  type Difficulty,
  type KnowledgeKeepersState,
  type Monster,
  type MonsterCategory,
  type PlayerClass,
  SHOP_ITEMS,
  type ShopItemId,
  type TriviaQuestion,
} from "../state";

const { phase, action, helper } = createGameFactories<KnowledgeKeepersState, BattleAction>();

// ============================================================================
// Monster Data
// ============================================================================

interface MonsterTemplate {
  name: string;
  category: MonsterCategory | "all";
  /** Specific topic within category - used to focus questions on one subject */
  subcategory: string | null;
  baseHp: number;
  attack: number;
}

// Tutorial monster (separate from main 7)
const TUTORIAL_MONSTER: MonsterTemplate = {
  name: "The Tutorial Imp",
  category: "pop-culture",
  subcategory: null,
  baseHp: 30,
  attack: 5,
};

// The 7 main monsters for The Gauntlet (mixed categories, no subcategories)
const GAUNTLET_MONSTERS: MonsterTemplate[] = [
  { name: "Gridiron Golem", category: "sports", subcategory: null, baseHp: 55, attack: 10 },
  { name: "Screen Specter", category: "entertainment", subcategory: null, baseHp: 50, attack: 12 },
  { name: "Meme Lord", category: "pop-culture", subcategory: null, baseHp: 60, attack: 13 },
  { name: "Lab Phantom", category: "science", subcategory: null, baseHp: 65, attack: 14 },
  { name: "Chronicle Wraith", category: "history", subcategory: null, baseHp: 70, attack: 16 },
  { name: "Atlas Titan", category: "geography", subcategory: null, baseHp: 75, attack: 18 },
  { name: "The Omniscient", category: "all", subcategory: null, baseHp: 150, attack: 25 },
];

// Sports course monsters - each focused on a specific sport
const SPORTS_MONSTERS: MonsterTemplate[] = [
  {
    name: "Pigskin Phantom",
    category: "sports",
    subcategory: "American football (NFL and college football)",
    baseHp: 50,
    attack: 10,
  },
  {
    name: "Hardwood Haunter",
    category: "sports",
    subcategory: "basketball (NBA and college basketball)",
    baseHp: 55,
    attack: 11,
  },
  {
    name: "Diamond Demon",
    category: "sports",
    subcategory: "baseball (MLB)",
    baseHp: 60,
    attack: 12,
  },
  {
    name: "Pitch Poltergeist",
    category: "sports",
    subcategory: "soccer (FIFA World Cup, Premier League, MLS)",
    baseHp: 65,
    attack: 14,
  },
  { name: "Ice Wraith", category: "sports", subcategory: "hockey (NHL)", baseHp: 70, attack: 16 },
  {
    name: "Bunker Beast",
    category: "sports",
    subcategory: "golf (PGA Tour, Masters, major championships, famous golfers)",
    baseHp: 75,
    attack: 18,
  },
  { name: "The Champion", category: "sports", subcategory: null, baseHp: 140, attack: 24 }, // Final boss: all sports
];

// Entertainment course monsters - each focused on a specific entertainment area
const ENTERTAINMENT_MONSTERS: MonsterTemplate[] = [
  {
    name: "Silver Screen Spirit",
    category: "entertainment",
    subcategory: "movies and cinema (Hollywood films, directors, actors)",
    baseHp: 50,
    attack: 10,
  },
  {
    name: "Streaming Shade",
    category: "entertainment",
    subcategory: "TV shows and streaming series (Netflix, HBO, network TV)",
    baseHp: 55,
    attack: 11,
  },
  {
    name: "Grammy Ghost",
    category: "entertainment",
    subcategory: "music (artists, albums, songs, bands, music history)",
    baseHp: 60,
    attack: 12,
  },
  {
    name: "Viral Vampire",
    category: "pop-culture",
    subcategory: "viral trends, memes, internet culture, and social media",
    baseHp: 65,
    attack: 14,
  },
  {
    name: "Celebrity Specter",
    category: "entertainment",
    subcategory: "celebrities (famous people, celebrity news, pop culture icons)",
    baseHp: 70,
    attack: 16,
  },
  {
    name: "Oscar Oracle",
    category: "entertainment",
    subcategory: "awards shows (Oscars, Grammys, Emmys, Golden Globes)",
    baseHp: 75,
    attack: 18,
  },
  { name: "The Superstar", category: "entertainment", subcategory: null, baseHp: 140, attack: 24 }, // Final boss: all entertainment
];

// Science course monsters - each focused on a specific scientific discipline
const SCIENCE_MONSTERS: MonsterTemplate[] = [
  {
    name: "Beaker Beast",
    category: "science",
    subcategory: "chemistry (elements, compounds, reactions, periodic table)",
    baseHp: 50,
    attack: 10,
  },
  {
    name: "Quantum Quake",
    category: "science",
    subcategory: "physics (mechanics, electricity, relativity, quantum physics)",
    baseHp: 55,
    attack: 11,
  },
  {
    name: "DNA Demon",
    category: "science",
    subcategory: "biology (anatomy, genetics, ecosystems, evolution)",
    baseHp: 60,
    attack: 12,
  },
  {
    name: "Nebula Nightmare",
    category: "science",
    subcategory: "space and astronomy (planets, stars, galaxies, NASA missions)",
    baseHp: 65,
    attack: 14,
  },
  {
    name: "Electron Entity",
    category: "science",
    subcategory: "technology and computing (inventions, computers, internet history)",
    baseHp: 70,
    attack: 16,
  },
  {
    name: "Einstein's Echo",
    category: "science",
    subcategory: "famous scientists and scientific discoveries throughout history",
    baseHp: 75,
    attack: 18,
  },
  { name: "The Professor", category: "science", subcategory: null, baseHp: 140, attack: 24 }, // Final boss: all science
];

// Forbidden Archives monsters - expert difficulty, all mixed categories
const FORBIDDEN_MONSTERS: MonsterTemplate[] = [
  {
    name: "The Forgotten One",
    category: "history",
    subcategory: "obscure historical events and forgotten civilizations",
    baseHp: 80,
    attack: 18,
  },
  {
    name: "Void Scholar",
    category: "science",
    subcategory: "cutting-edge scientific theories and recent discoveries",
    baseHp: 85,
    attack: 19,
  },
  {
    name: "Memory Eater",
    category: "entertainment",
    subcategory: "cult classics, underground music, and indie films",
    baseHp: 90,
    attack: 20,
  },
  {
    name: "Time Paradox",
    category: "pop-culture",
    subcategory: "retro gaming, 90s culture, and forgotten trends",
    baseHp: 95,
    attack: 21,
  },
  {
    name: "Lost Cartographer",
    category: "geography",
    subcategory: "obscure countries, disputed territories, and remote locations",
    baseHp: 100,
    attack: 22,
  },
  {
    name: "Ghost of Champions",
    category: "sports",
    subcategory: "historic sports moments, retired athletes, and defunct leagues",
    baseHp: 105,
    attack: 23,
  },
  { name: "The Archivist", category: "all", subcategory: null, baseHp: 200, attack: 30 }, // Ultimate final boss
];

function getMonstersForCourse(courseId: CourseId): MonsterTemplate[] {
  switch (courseId) {
    case "sports":
      return SPORTS_MONSTERS;
    case "entertainment":
      return ENTERTAINMENT_MONSTERS;
    case "science":
      return SCIENCE_MONSTERS;
    case "forbidden":
      return FORBIDDEN_MONSTERS;
    default:
      return GAUNTLET_MONSTERS;
  }
}

const TOTAL_MONSTERS = 7;

const ALL_CATEGORIES: MonsterCategory[] = [
  "sports",
  "entertainment",
  "pop-culture",
  "science",
  "history",
  "geography",
];

// ============================================================================
// Helpers
// ============================================================================

function createMonster(state: KnowledgeKeepersState): Monster {
  const courseId = state.selectedCourse ?? "gauntlet";
  const monsters = getMonstersForCourse(courseId);
  const index = state.monstersDefeated;
  const template = monsters[Math.min(index, monsters.length - 1)];
  const scaling = 1 + index * 0.05;
  const scaledHp = Math.floor(template.baseHp * scaling);

  // Reset final boss tracking when spawning final boss
  if (template.category === "all") {
    state.finalBossCategoryIndex = 0;
    state.finalBossQuestionsAsked = [];
  }

  return {
    name: template.name,
    category: template.category === "all" ? "pop-culture" : template.category,
    subcategory: template.subcategory,
    maxHp: scaledHp,
    hp: scaledHp,
    attack: template.attack,
    defeated: false,
  };
}

function createTutorialMonster(): Monster {
  return {
    name: TUTORIAL_MONSTER.name,
    category: TUTORIAL_MONSTER.category as MonsterCategory,
    subcategory: TUTORIAL_MONSTER.subcategory,
    maxHp: TUTORIAL_MONSTER.baseHp,
    hp: TUTORIAL_MONSTER.baseHp,
    attack: TUTORIAL_MONSTER.attack,
    defeated: false,
  };
}

function isFinalBoss(monstersDefeated: number): boolean {
  return monstersDefeated === TOTAL_MONSTERS - 1;
}

function calculateDamage(state: KnowledgeKeepersState, answerTimeMs: number): DamageResult {
  const classInfo = state.playerClass ? CLASS_DATA[state.playerClass] : null;
  const baseDamage = state.baseDamage;

  // Critical hit: answer under 7 seconds OR battle cry active OR 12s if crit boost
  const critWindow = state.hasCritBoost ? 12000 : 7000;
  const isCritical = answerTimeMs < critWindow || state.battleCryActive;
  const criticalMultiplier = isCritical ? 2 : 1;
  const wasBattleCry = state.battleCryActive;

  // Combo bonus: 10% per combo, doubled for rogue
  const comboRate = state.playerClass === "rogue" ? 0.2 : 0.1;
  const comboBonus = Math.floor(baseDamage * state.combo * comboRate);

  // Class bonus/penalty
  let classBonus = 0;
  if (classInfo && state.currentMonster) {
    if (state.currentMonster.category === classInfo.strongCategory) {
      classBonus = Math.floor(baseDamage * 0.25);
    } else if (state.currentMonster.category === classInfo.weakCategory) {
      classBonus = -Math.floor(baseDamage * 0.15);
    }
  }

  // Warrior rage: +50% when below 30% HP
  let rageBonus = 0;
  if (state.playerClass === "warrior" && state.playerHp < state.playerMaxHp * 0.3) {
    rageBonus = Math.floor(baseDamage * 0.5);
  }

  const totalDamage = Math.max(
    1,
    (baseDamage + comboBonus + classBonus + rageBonus) * criticalMultiplier,
  );

  return {
    baseDamage,
    comboBonus,
    criticalMultiplier,
    classBonus,
    rageBonus,
    totalDamage,
    isCritical,
    wasBattleCry,
  };
}

// XP rewards
const XP_CORRECT_ANSWER = 10;
const XP_CRITICAL_HIT = 5;
const XP_COMBO_BONUS = 2; // per combo level
const XP_MONSTER_DEFEATED = 50;
const XP_BOSS_DEFEATED = 200;
const XP_VICTORY = 500;

const checkAndAwardAchievement = helper(
  async (services, state, achievementId: AchievementId, message?: string): Promise<boolean> => {
    if (state.progress.achievements.includes(achievementId)) {
      return false; // Already have it
    }

    state.progress.achievements.push(achievementId);
    await services.events.toast({
      message: message ?? `🏆 Achievement Unlocked!`,
      type: "success",
      duration: 3000,
    });
    return true;
  },
);

const checkAchievements = helper(async (services, state): Promise<void> => {
  // First blood
  if (state.monstersDefeated >= 1 || state.progress.monstersDefeated >= 1) {
    await checkAndAwardAchievement(services, state, "first_blood", "🏆 First Blood!");
  }

  // Combo achievements
  if (state.combo >= 5 || state.highestComboThisRun >= 5) {
    await checkAndAwardAchievement(services, state, "combo_5", "🏆 Combo Master!");
  }
  if (state.combo >= 10 || state.highestComboThisRun >= 10) {
    await checkAndAwardAchievement(services, state, "combo_10", "🏆 Unstoppable!");
  }

  // Speed demon - 5 crits in one run
  if (state.criticalHitsThisRun >= 5) {
    await checkAndAwardAchievement(services, state, "speed_demon", "🏆 Speed Demon!");
  }

  // Crit streak
  if (state.maxCriticalHitStreak >= 3) {
    await checkAndAwardAchievement(services, state, "crit_streak_3", "🏆 Lightning Reflexes!");
  }

  // XP milestones
  if (state.progress.totalXpEarned >= 1000) {
    await checkAndAwardAchievement(services, state, "xp_1000", "🏆 Knowledge Seeker!");
  }
  if (state.progress.totalXpEarned >= 5000) {
    await checkAndAwardAchievement(services, state, "xp_5000", "🏆 Learned Scholar!");
  }
  if (state.progress.totalXpEarned >= 10000) {
    const unlocked = await checkAndAwardAchievement(
      services,
      state,
      "xp_10000",
      "🏆 Grand Sage! Forbidden Archives unlocked!",
    );
    if (unlocked && !state.progress.unlockedCourses.includes("forbidden")) {
      state.progress.unlockedCourses.push("forbidden");
    }
  }
});

function awardXp(state: KnowledgeKeepersState, amount: number): number {
  // Difficulty multiplier
  const difficultyMultiplier = state.selectedDifficulty
    ? DIFFICULTY_DATA[state.selectedDifficulty].xpMultiplier
    : 1;
  // XP boost from consumable
  const boostMultiplier = state.hasXpBoost ? 1.5 : 1;
  const xp = Math.floor(amount * difficultyMultiplier * boostMultiplier);
  state.xpEarnedThisRun += xp;
  state.progress.xp += xp;
  state.progress.totalXpEarned += xp;
  return xp;
}

function getDifficultyInstructions(difficulty: Difficulty): string {
  switch (difficulty) {
    case "easy":
      return `EASY MODE: Generate a straightforward question that most people would know. Use well-known facts, famous examples, and clear-cut answers. Avoid obscure details or trick questions.`;
    case "medium":
      return `MEDIUM MODE: Generate a moderately challenging question. It should require some knowledge but not be obscure. Mix well-known facts with slightly less obvious details.`;
    case "hard":
      return `HARD MODE: Generate a challenging question that requires deeper knowledge. Include specific details, dates, statistics, or lesser-known facts. Make the wrong answers plausible.`;
    case "all-knowing":
      return `ALL KNOWING MODE: Generate an expert-level question that would challenge enthusiasts. Use obscure facts, specific statistics, historical details, or technical information. This should test deep expertise in the subject.`;
  }
}

// ============================================================================
// Phases
// ============================================================================

export const phases = {
  start: phase({
    async getActions(_services, state, _playerId) {
      if (state.showHowToPlay) {
        return [action({ name: "closeHowToPlay", label: "Back" })];
      }

      if (state.showAchievements) {
        return [action({ name: "closeAchievements", label: "Back" })];
      }

      if (state.showShop) {
        // Shop actions
        const shopActions: AvailableAction<BattleAction>[] = [
          action({ name: "closeShop", label: "Back" }),
        ];

        for (const item of SHOP_ITEMS) {
          const canBuy = state.progress.xp >= item.price;
          // Check if course already unlocked
          if (item.type === "course") {
            const courseId = item.id.replace("course_", "") as CourseId;
            if (state.progress.unlockedCourses.includes(courseId)) continue;
          }
          if (canBuy) {
            shopActions.push(
              action({
                name: "buyItem",
                label: `${item.name} (${item.price} XP)`,
                data: { itemId: item.id },
              }),
            );
          }
        }
        return shopActions;
      }

      // Main start screen
      const startActions: AvailableAction<BattleAction>[] = [];

      if (state.progress.xp > 0 || state.progress.totalXpEarned > 0) {
        startActions.push(action({ name: "openShop", label: "Shop" }));
      }
      startActions.push(action({ name: "openAchievements", label: "Achievements" }));
      startActions.push(action({ name: "openHowToPlay", label: "How to Play" }));
      startActions.push(action({ name: "startTutorial", label: "Play Tutorial" }));
      startActions.push(action({ name: "skipTutorial", label: "Start Battle" }));
      return startActions;
    },

    async onAction(
      services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<KnowledgeKeepersState>> {
      if (action.name === "openHowToPlay") {
        state.showHowToPlay = true;
        return { state };
      }

      if (action.name === "closeHowToPlay") {
        state.showHowToPlay = false;
        return { state };
      }

      if (action.name === "openAchievements") {
        state.showAchievements = true;
        return { state };
      }

      if (action.name === "closeAchievements") {
        state.showAchievements = false;
        return { state };
      }

      if (action.name === "openShop") {
        state.showShop = true;
        return { state };
      }

      if (action.name === "closeShop") {
        state.showShop = false;
        return { state };
      }

      if (action.name === "buyItem") {
        const itemId = (action as { name: "buyItem"; data: { itemId: ShopItemId } }).data.itemId;
        const item = SHOP_ITEMS.find((i) => i.id === itemId);
        if (!item || state.progress.xp < item.price) return { state };

        state.progress.xp -= item.price;

        if (item.type === "course") {
          const courseId = item.id.replace("course_", "") as CourseId;
          if (!state.progress.unlockedCourses.includes(courseId)) {
            state.progress.unlockedCourses.push(courseId);
          }
          await services.events.toast({ message: `🔓 Unlocked ${item.name}!`, type: "success" });
        } else if (item.type === "consumable") {
          // Add to consumables
          switch (itemId) {
            case "extra_life":
              state.progress.consumables.extraLife += 1;
              break;
            case "crit_boost":
              state.progress.consumables.critBoost += 1;
              break;
            case "combo_shield":
              state.progress.consumables.comboShield += 1;
              break;
            case "xp_boost":
              state.progress.consumables.xpBoost += 1;
              break;
          }
          await services.events.toast({ message: `🛒 Purchased ${item.name}!`, type: "success" });
        }

        // Save progress
        await services.playerContent.set("progress", state.progress);
        await services.events.playSound("coin-collect");
        return { state };
      }

      if (action.name === "startTutorial") {
        state.showTutorialChoice = false;
        state.inTutorial = true;
        state.currentMonster = createTutorialMonster();
        return { state, reset: "battle" };
      }

      if (action.name === "skipTutorial") {
        state.showTutorialChoice = false;

        // Activate purchased consumables
        if (state.progress.consumables.extraLife > 0) {
          state.hasExtraLife = true;
          state.progress.consumables.extraLife -= 1;
        }
        if (state.progress.consumables.critBoost > 0) {
          state.hasCritBoost = true;
          state.progress.consumables.critBoost -= 1;
        }
        if (state.progress.consumables.comboShield > 0) {
          state.hasComboShield = true;
          state.progress.consumables.comboShield -= 1;
        }
        if (state.progress.consumables.xpBoost > 0) {
          state.hasXpBoost = true;
          state.progress.consumables.xpBoost -= 1;
        }

        // Save after consuming
        await services.playerContent.set("progress", state.progress);

        // Go to course selection if multiple courses unlocked
        if (state.progress.unlockedCourses.length > 1) {
          state.showCourseSelection = true;
          return { state, reset: "courseSelection" };
        }

        // Otherwise go straight to difficulty selection
        state.selectedCourse = "gauntlet";
        state.showDifficultySelection = true;
        return { state, reset: "difficultySelection" };
      }

      return { state };
    },
  }),

  courseSelection: phase({
    async getActions(_services, state, _playerId) {
      const actions: AvailableAction<BattleAction>[] = [];

      for (const courseId of state.progress.unlockedCourses) {
        const course = COURSES[courseId];
        if (course) {
          actions.push(
            action({
              name: "selectCourse",
              label: course.name,
              data: { courseId },
            }),
          );
        }
      }

      return actions;
    },

    async onAction(
      _services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<KnowledgeKeepersState>> {
      if (action.name === "selectCourse") {
        const { courseId } = (action as { name: "selectCourse"; data: { courseId: CourseId } })
          .data;
        state.selectedCourse = courseId;
        state.showCourseSelection = false;
        state.showDifficultySelection = true;
        return { state, reset: "difficultySelection" };
      }
      return { state };
    },
  }),

  difficultySelection: phase({
    async getActions(_services, _state, _playerId) {
      return (["easy", "medium", "hard", "all-knowing"] as Difficulty[]).map((d) =>
        action({
          name: "selectDifficulty",
          label: DIFFICULTY_DATA[d].name,
          data: { difficulty: d },
        }),
      );
    },

    async onAction(
      services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<KnowledgeKeepersState>> {
      if (action.name === "selectDifficulty") {
        const { difficulty } = (
          action as { name: "selectDifficulty"; data: { difficulty: Difficulty } }
        ).data;
        state.selectedDifficulty = difficulty;
        state.showDifficultySelection = false;
        state.showClassSelection = true;

        const diffInfo = DIFFICULTY_DATA[difficulty];
        await services.events.toast({
          message: `${diffInfo.name} difficulty: ${diffInfo.xpMultiplier}x XP`,
          type: "info",
        });

        return { state, reset: "classSelection" };
      }
      return { state };
    },
  }),

  classSelection: phase({
    async getActions(_services, _state, _playerId) {
      return (["warrior", "paladin", "mage", "rogue"] as PlayerClass[]).map((pc) =>
        action({
          name: "selectClass",
          label: CLASS_DATA[pc].name,
          data: { playerClass: pc },
        }),
      );
    },

    async onAction(
      services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<KnowledgeKeepersState>> {
      if (action.name === "selectClass") {
        const { playerClass } = (
          action as { name: "selectClass"; data: { playerClass: PlayerClass } }
        ).data;
        const classInfo = CLASS_DATA[playerClass];

        state.playerClass = playerClass;
        state.playerMaxHp = classInfo.maxHp;
        state.playerHp = classInfo.maxHp;
        state.baseDamage = classInfo.baseDamage;
        state.abilityUsesRemaining = classInfo.ability.maxUses;
        state.showClassSelection = false;

        await services.events.toast({
          message: `You are now a ${classInfo.name}!`,
          type: "success",
        });

        // Start the battle
        state.currentMonster = createMonster(state);
        return { state, reset: "battle" };
      }
      return { state };
    },
  }),

  battle: phase({
    async onEnter(services, state): Promise<PhaseResult<KnowledgeKeepersState>> {
      // Generate a question for the current monster
      const monster = state.currentMonster;
      if (!monster) {
        return { state };
      }

      // Determine category - for final boss, cycle through ALL categories evenly
      let category: MonsterCategory;
      const courseId = state.selectedCourse ?? "gauntlet";
      const monsters = getMonstersForCourse(courseId);
      const currentTemplate = monsters[Math.min(state.monstersDefeated, monsters.length - 1)];
      const isFinalBossMonster = currentTemplate?.category === "all";

      if (isFinalBossMonster) {
        // Cycle through categories to ensure variety - each question is from a different category
        category = ALL_CATEGORIES[state.finalBossCategoryIndex % ALL_CATEGORIES.length];
        state.finalBossCategoryIndex++;
      } else {
        category = monster.category;
      }

      // Get subcategory from monster if available
      const subcategory = monster.subcategory;

      // Don't use topic suggestions - they can confuse the LLM about the category
      // The category enforcement in the prompt is sufficient

      // Build list of previous questions to avoid repeats
      // For final bosses: send ALL questions from the entire run PLUS final boss specific questions
      // This ensures the final boss never repeats ANY question from the run
      let previousQuestions: string;
      if (isFinalBossMonster) {
        // Combine ALL questions from the run with final boss specific questions
        const allQuestions = [...state.askedQuestions, ...state.finalBossQuestionsAsked];
        previousQuestions = allQuestions.length > 0 ? allQuestions.join("\n- ") : "";
      } else {
        const questionsToSend = state.askedQuestions.slice(-15);
        previousQuestions = questionsToSend.length > 0 ? questionsToSend.join("\n- ") : "";
      }

      // Get difficulty instructions
      const difficulty = state.selectedDifficulty ?? "medium";
      const difficultyInstructions = getDifficultyInstructions(difficulty);

      const generated = (await services.llm.call("generateQuestion", {
        category,
        subcategory: subcategory ?? "",
        previousQuestions: previousQuestions ? `- ${previousQuestions}` : "",
        difficulty,
        difficultyInstructions,
      })) as TriviaQuestion;

      // Track this question to prevent future repeats
      state.askedQuestions.push(generated.question);

      // Also track in final boss specific list
      if (isFinalBossMonster) {
        state.finalBossQuestionsAsked.push(generated.question);
      }

      state.currentQuestion = generated;
      state.lastAnswerCorrect = null;
      state.lastDamageResult = null;
      state.playerDamageTaken = null;
      state.eliminatedOptionIndices = [];

      // Announce final boss
      if (isFinalBoss(state.monstersDefeated) && !state.inTutorial) {
        await services.events.toast({
          message: `⚔️ FINAL BOSS: ${monster.name}!`,
          type: "info",
          duration: 3000,
        });
      }

      state.questionStartedAt = await services.date.now();

      return { state };
    },

    async getActions(_services, state, _playerId) {
      // Revive prompt
      if (state.showRevivePrompt) {
        return [action({ name: "useRevive", label: "Use Phoenix Feather" })];
      }

      // After answering, only continue is available
      if (state.lastAnswerCorrect !== null) {
        return [action({ name: "continue", label: "Continue" })];
      }

      const actions: AvailableAction<BattleAction>[] = [];

      // Answer options (excluding eliminated options for mage)
      if (state.currentQuestion) {
        state.currentQuestion.options.forEach((_, index) => {
          if (!state.eliminatedOptionIndices.includes(index)) {
            actions.push(
              action({
                name: "answer",
                label: `Answer ${index + 1}`,
                data: { index },
              }),
            );
          }
        });
      }

      // Ability button if player has a class and uses remaining
      if (state.playerClass && state.abilityUsesRemaining > 0) {
        const canUse = (() => {
          switch (state.playerClass) {
            case "warrior":
              return !state.battleCryActive;
            case "paladin":
              return state.playerHp < state.playerMaxHp; // Only once per question
            case "mage":
              return state.eliminatedOptionIndices.length === 0; // Only once per question
            case "rogue":
              return !state.smokeBombActive;
            default:
              return false;
          }
        })();

        if (canUse) {
          const abilityName = CLASS_DATA[state.playerClass].ability.name;
          actions.push(action({ name: "useAbility", label: abilityName }));
        }
      }

      return actions;
    },

    async onAction(
      services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<KnowledgeKeepersState>> {
      if (action.name === "useRevive") {
        state.showRevivePrompt = false;
        state.hasExtraLife = false;
        state.extraLifeUsed = true;
        state.playerHp = Math.floor(state.playerMaxHp * 0.5);
        await services.events.toast({
          message: "🔥 Phoenix Feather! You rise again!",
          type: "success",
        });
        await services.events.playSound("level-up");
        return { state };
      }

      if (action.name === "useAbility") {
        state.abilityUsesRemaining--;

        switch (state.playerClass) {
          case "warrior":
            state.battleCryActive = true;
            await services.events.toast({
              message: "⚔️ Battle Cry! Next hit is critical!",
              type: "success",
            });
            await services.events.playSound("level-up");
            break;

          case "paladin": {
            const healAmount = 30;
            const oldHp = state.playerHp;
            state.playerHp = Math.min(state.playerMaxHp, state.playerHp + healAmount);
            const actualHeal = state.playerHp - oldHp;
            await services.events.toast({
              message: `✨ Lay on Hands! +${actualHeal} HP`,
              type: "success",
            });
            await services.events.playSound("level-up");
            break;
          }

          case "mage": {
            // Eliminate two wrong answers (50/50)
            if (state.currentQuestion) {
              const wrongIndices = state.currentQuestion.options
                .map((_, i) => i)
                .filter((i) => i !== state.currentQuestion!.correctIndex);
              const shuffled = await services.random.shuffle([...wrongIndices]);
              state.eliminatedOptionIndices = shuffled.slice(0, 2);
              await services.events.toast({
                message: "🔮 Premonition! 50/50 — two wrong answers eliminated!",
                type: "success",
              });
              await services.events.playSound("level-up");
            }
            break;
          }

          case "rogue":
            state.smokeBombActive = true;
            await services.events.toast({
              message: "💨 Smoke Bomb! Protected from next miss!",
              type: "success",
            });
            await services.events.playSound("level-up");
            break;
        }

        return { state };
      }

      if (action.name === "answer") {
        const { index } = (action as { name: "answer"; data: { index: number } }).data;
        const isCorrect = state.currentQuestion?.correctIndex === index;
        const now = await services.date.now();
        const answerTimeMs = state.questionStartedAt ? now - state.questionStartedAt : 10000;

        state.lastAnswerCorrect = isCorrect;

        if (isCorrect) {
          // Correct answer
          const damageResult = calculateDamage(state, answerTimeMs);
          state.lastDamageResult = damageResult;
          state.combo++;
          state.highestComboThisRun = Math.max(state.highestComboThisRun, state.combo);

          // Award XP
          awardXp(state, XP_CORRECT_ANSWER);
          if (damageResult.isCritical) {
            awardXp(state, XP_CRITICAL_HIT);
            state.criticalHitsThisRun++;
            state.criticalHitStreak++;
            state.maxCriticalHitStreak = Math.max(
              state.maxCriticalHitStreak,
              state.criticalHitStreak,
            );
          } else {
            state.criticalHitStreak = 0;
          }
          awardXp(state, XP_COMBO_BONUS * state.combo);

          // Clear battle cry after use
          if (state.battleCryActive) {
            state.battleCryActive = false;
          }

          // Apply damage
          if (state.currentMonster) {
            state.currentMonster.hp = Math.max(
              0,
              state.currentMonster.hp - damageResult.totalDamage,
            );
          }

          // Paladin healing on 3+ combo
          if (state.playerClass === "paladin" && state.combo >= 3) {
            const healAmount = 10;
            const oldHp = state.playerHp;
            state.playerHp = Math.min(state.playerMaxHp, state.playerHp + healAmount);
            state.lastDamageResult.healed = state.playerHp - oldHp;
          }

          // Mage mana surge on crit
          if (state.playerClass === "mage" && damageResult.isCritical) {
            const maxUses = CLASS_DATA.mage.ability.maxUses;
            if (state.abilityUsesRemaining < maxUses) {
              state.abilityUsesRemaining++;
              state.lastDamageResult.manaSurge = true;
            }
          }

          await services.events.playSound("chime");

          if (damageResult.isCritical) {
            if (damageResult.wasBattleCry) {
              await services.events.toast({ message: "⚔️ BATTLE CRY CRITICAL!", type: "success" });
            } else if (state.lastDamageResult?.manaSurge) {
              await services.events.toast({
                message: "⚡ CRITICAL HIT! +1 Premonition!",
                type: "success",
              });
            } else {
              await services.events.toast({ message: "⚡ CRITICAL HIT!", type: "success" });
            }
          }

          // Check achievements after correct answer
          await checkAchievements(services, state);
        } else {
          // Wrong answer
          const hadComboShield = state.hasComboShield && !state.comboShieldUsed && state.combo > 0;

          if (hadComboShield) {
            state.comboShieldUsed = true;
            await services.events.toast({
              message: "🛡️ Combo Shield protected your streak!",
              type: "info",
            });
          } else {
            state.combo = 0;
          }

          // Check for smoke bomb protection
          if (state.smokeBombActive) {
            state.smokeBombActive = false;
            state.playerDamageTaken = 0;
            await services.events.toast({
              message: "💨 Smoke Bomb absorbed the hit!",
              type: "info",
            });
            await services.events.playSound("buzz");
          } else {
            const monsterDamage = state.currentMonster?.attack ?? 10;
            state.playerDamageTaken = monsterDamage;
            state.playerHp = Math.max(0, state.playerHp - monsterDamage);
            state.damageTakenThisRun += monsterDamage;
            state.damageThisMonster += monsterDamage;
            await services.events.playSound("buzz");

            // Check for death
            if (state.playerHp <= 0) {
              // Check for extra life
              if (state.hasExtraLife && !state.extraLifeUsed) {
                state.showRevivePrompt = true;
                return { state };
              }

              state.gameOver = true;

              // Update progress
              state.progress.gamesPlayed++;
              state.progress.monstersDefeated += state.monstersDefeated;
              state.progress.highestCombo = Math.max(
                state.progress.highestCombo,
                state.highestComboThisRun,
              );
              await services.playerContent.set("progress", state.progress);

              return {
                state,
                complete: true,
                results: [
                  {
                    playerId: state.players[0].id,
                    outcome: "loss",
                    score: state.monstersDefeated * 100 + state.xpEarnedThisRun,
                  },
                ],
              };
            }
          }
        }

        return { state };
      }

      if (action.name === "continue") {
        // Check if monster is defeated
        if (state.currentMonster && state.currentMonster.hp <= 0) {
          state.currentMonster.defeated = true;

          // Tutorial complete - go to course/class selection
          if (state.inTutorial) {
            state.inTutorial = false;

            // Activate purchased consumables
            if (state.progress.consumables.extraLife > 0) {
              state.hasExtraLife = true;
              state.progress.consumables.extraLife -= 1;
            }
            if (state.progress.consumables.critBoost > 0) {
              state.hasCritBoost = true;
              state.progress.consumables.critBoost -= 1;
            }
            if (state.progress.consumables.comboShield > 0) {
              state.hasComboShield = true;
              state.progress.consumables.comboShield -= 1;
            }
            if (state.progress.consumables.xpBoost > 0) {
              state.hasXpBoost = true;
              state.progress.consumables.xpBoost -= 1;
            }

            await services.playerContent.set("progress", state.progress);

            // Go to course selection if multiple courses unlocked
            if (state.progress.unlockedCourses.length > 1) {
              state.showCourseSelection = true;
              return { state, reset: "courseSelection" };
            }

            // Otherwise go straight to difficulty selection
            state.selectedCourse = "gauntlet";
            state.showDifficultySelection = true;
            return { state, reset: "difficultySelection" };
          }

          // Check if monster was defeated without taking damage
          if (state.damageThisMonster === 0) {
            state.monstersDefeatedWithoutDamage++;
            await checkAndAwardAchievement(services, state, "perfect_monster", "🏆 Flawless!");
          }
          state.damageThisMonster = 0; // Reset for next monster

          state.monstersDefeated++;

          // Award XP for defeating monster
          if (isFinalBoss(state.monstersDefeated - 1)) {
            awardXp(state, XP_BOSS_DEFEATED);
          } else {
            awardXp(state, XP_MONSTER_DEFEATED);
          }

          // Check for victory
          if (state.monstersDefeated >= TOTAL_MONSTERS) {
            state.victory = true;
            state.gameOver = true;

            // Victory XP bonus
            awardXp(state, XP_VICTORY);

            // Course completion achievements
            const courseId = state.selectedCourse ?? "gauntlet";
            switch (courseId) {
              case "gauntlet":
                await checkAndAwardAchievement(
                  services,
                  state,
                  "gauntlet_complete",
                  "🏆 Gauntlet Champion!",
                );
                break;
              case "sports":
                await checkAndAwardAchievement(
                  services,
                  state,
                  "sports_complete",
                  "🏆 Sports Legend!",
                );
                break;
              case "entertainment":
                await checkAndAwardAchievement(
                  services,
                  state,
                  "entertainment_complete",
                  "🏆 Hollywood Star!",
                );
                break;
              case "science":
                await checkAndAwardAchievement(
                  services,
                  state,
                  "science_complete",
                  "🏆 Mad Scientist!",
                );
                break;
              case "forbidden":
                await checkAndAwardAchievement(
                  services,
                  state,
                  "forbidden_complete",
                  "🏆 Keeper of Secrets!",
                );
                break;
            }

            // Class win achievements
            if (state.playerClass && !state.progress.classWins.includes(state.playerClass)) {
              state.progress.classWins.push(state.playerClass);

              switch (state.playerClass) {
                case "warrior":
                  await checkAndAwardAchievement(
                    services,
                    state,
                    "class_warrior",
                    "🏆 Battle Hardened!",
                  );
                  break;
                case "paladin":
                  await checkAndAwardAchievement(
                    services,
                    state,
                    "class_paladin",
                    "🏆 Divine Champion!",
                  );
                  break;
                case "mage":
                  await checkAndAwardAchievement(
                    services,
                    state,
                    "class_mage",
                    "🏆 Arcane Master!",
                  );
                  break;
                case "rogue":
                  await checkAndAwardAchievement(
                    services,
                    state,
                    "class_rogue",
                    "🏆 Shadow Walker!",
                  );
                  break;
              }

              // Check for all classes
              if (state.progress.classWins.length >= 4) {
                await checkAndAwardAchievement(
                  services,
                  state,
                  "all_classes",
                  "🏆 Jack of All Trades!",
                );
              }
            }

            // Survivor achievement (5 HP or less)
            if (state.playerHp <= 5) {
              await checkAndAwardAchievement(services, state, "survivor", "🏆 Survivor!");
            }

            // No damage run
            if (state.damageTakenThisRun === 0) {
              await checkAndAwardAchievement(services, state, "no_damage_run", "🏆 Untouchable!");
            }

            // Update progress
            state.progress.gamesPlayed++;
            state.progress.gamesWon++;
            state.progress.monstersDefeated += state.monstersDefeated;
            state.progress.highestCombo = Math.max(
              state.progress.highestCombo,
              state.highestComboThisRun,
            );
            await services.playerContent.set("progress", state.progress);

            return {
              state,
              complete: true,
              results: [
                {
                  playerId: state.players[0].id,
                  outcome: "win",
                  score: state.monstersDefeated * 100 + state.xpEarnedThisRun + state.playerHp,
                },
              ],
            };
          }

          // Spawn next monster
          state.currentMonster = createMonster(state);
        }

        // Next question
        return { state, reset: "battle" };
      }

      return { state };
    },
  }),
};
