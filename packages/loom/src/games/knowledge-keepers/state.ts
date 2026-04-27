import { GameState, type Player } from "../../sdk";

// ============================================================================
// Types
// ============================================================================

export type MonsterCategory =
  | "sports"
  | "entertainment"
  | "pop-culture"
  | "science"
  | "history"
  | "geography";

export type Difficulty = "easy" | "medium" | "hard" | "all-knowing";

export interface DifficultyInfo {
  name: string;
  description: string;
  xpMultiplier: number;
  icon: string;
}

export const DIFFICULTY_DATA: Record<Difficulty, DifficultyInfo> = {
  easy: {
    name: "Easy",
    description: "Simpler questions, 0.5x XP",
    xpMultiplier: 0.5,
    icon: "leaf",
  },
  medium: {
    name: "Medium",
    description: "Standard difficulty, 1x XP",
    xpMultiplier: 1.0,
    icon: "star",
  },
  hard: {
    name: "Hard",
    description: "Challenging questions, 1.25x XP",
    xpMultiplier: 1.25,
    icon: "fire",
  },
  "all-knowing": {
    name: "All Knowing",
    description: "Expert-level, 1.5x XP",
    xpMultiplier: 1.5,
    icon: "crown",
  },
};

export interface Monster {
  name: string;
  category: MonsterCategory;
  /** Specific topic within the category (e.g., "football", "basketball", "movies") */
  subcategory: string | null;
  maxHp: number;
  hp: number;
  attack: number;
  defeated: boolean;
}

export type PlayerClass = "warrior" | "paladin" | "mage" | "rogue";

export interface AbilityInfo {
  name: string;
  description: string;
  maxUses: number;
  icon: string;
}

export interface ClassInfo {
  name: string;
  description: string;
  maxHp: number;
  baseDamage: number;
  /** Category that gives bonus damage */
  strongCategory: MonsterCategory;
  /** Category that gives penalty */
  weakCategory: MonsterCategory;
  specialAbility: string;
  ability: AbilityInfo;
}

export const CLASS_DATA: Record<PlayerClass, ClassInfo> = {
  warrior: {
    name: "Warrior",
    description: "High HP, bonus vs Sports",
    maxHp: 120,
    baseDamage: 12,
    strongCategory: "sports",
    weakCategory: "history",
    specialAbility: "Rage: +50% damage when below 30% HP",
    ability: {
      name: "Battle Cry",
      description: "Next correct answer is a guaranteed critical hit",
      maxUses: 2,
      icon: "sword",
    },
  },
  paladin: {
    name: "Paladin",
    description: "Balanced with healing",
    maxHp: 100,
    baseDamage: 10,
    strongCategory: "history",
    weakCategory: "pop-culture",
    specialAbility: "Divine Shield: Heal 10 HP on 3+ combo",
    ability: {
      name: "Lay on Hands",
      description: "Instantly restore 30 HP",
      maxUses: 2,
      icon: "heart",
    },
  },
  mage: {
    name: "Mage",
    description: "High damage, low HP",
    maxHp: 70,
    baseDamage: 18,
    strongCategory: "science",
    weakCategory: "sports",
    specialAbility: "Mana Surge: Critical hits restore 1 Premonition use",
    ability: {
      name: "Premonition",
      description: "Reveal and eliminate two wrong answers (50/50)",
      maxUses: 3,
      icon: "eye",
    },
  },
  rogue: {
    name: "Rogue",
    description: "Fast, combo master",
    maxHp: 85,
    baseDamage: 14,
    strongCategory: "pop-culture",
    weakCategory: "science",
    specialAbility: "Flurry: Combo damage bonus doubled",
    ability: {
      name: "Smoke Bomb",
      description: "Next wrong answer deals no damage",
      maxUses: 2,
      icon: "cloud",
    },
  },
};

// ============================================================================
// Courses
// ============================================================================

export type CourseId = "gauntlet" | "sports" | "entertainment" | "science" | "forbidden";

export interface CourseInfo {
  id: CourseId;
  name: string;
  description: string;
  icon: string;
  price: number; // 0 = free/unlocked by default
  categories: MonsterCategory[];
}

export const COURSES: Record<CourseId, CourseInfo> = {
  gauntlet: {
    id: "gauntlet",
    name: "The Gauntlet",
    description: "Face all categories in the classic mixed challenge",
    icon: "skull",
    price: 0,
    categories: ["sports", "entertainment", "pop-culture", "science", "history", "geography"],
  },
  sports: {
    id: "sports",
    name: "Sports Arena",
    description: "Football, basketball, baseball, soccer, and more",
    icon: "trophy",
    price: 1500,
    categories: ["sports"],
  },
  entertainment: {
    id: "entertainment",
    name: "Hollywood Studio",
    description: "Movies, TV shows, music, and celebrities",
    icon: "star",
    price: 1500,
    categories: ["entertainment", "pop-culture"],
  },
  science: {
    id: "science",
    name: "Science Lab",
    description: "Biology, chemistry, physics, and space",
    icon: "potion",
    price: 1500,
    categories: ["science"],
  },
  forbidden: {
    id: "forbidden",
    name: "Forbidden Archives",
    description: "The ultimate challenge — unlocked at 10,000 XP",
    icon: "magic",
    price: 0, // Free but requires 10k XP threshold
    categories: ["sports", "entertainment", "pop-culture", "science", "history", "geography"],
  },
};

// Secret course XP threshold
export const FORBIDDEN_ARCHIVES_XP_THRESHOLD = 10000;

// ============================================================================
// Shop Items
// ============================================================================

export type ShopItemId =
  | "extra_life"
  | "crit_boost"
  | "combo_shield"
  | "xp_boost"
  | "course_sports"
  | "course_entertainment"
  | "course_science";

export interface ShopItem {
  id: ShopItemId;
  name: string;
  description: string;
  price: number;
  icon: string;
  type: "consumable" | "permanent" | "course";
  /** For consumables, how many uses per purchase */
  uses?: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Consumables (bought per-run)
  {
    id: "extra_life",
    name: "Phoenix Feather",
    description: "Revive once per run with 50% HP",
    price: 200,
    icon: "heart",
    type: "consumable",
    uses: 1,
  },
  {
    id: "crit_boost",
    name: "Time Dilation",
    description: "Critical hit window extended to 12 seconds",
    price: 150,
    icon: "clock",
    type: "consumable",
  },
  {
    id: "combo_shield",
    name: "Combo Shield",
    description: "First wrong answer doesn't break your combo",
    price: 100,
    icon: "shield",
    type: "consumable",
    uses: 1,
  },
  {
    id: "xp_boost",
    name: "Scholar's Tome",
    description: "+50% XP earned this run",
    price: 250,
    icon: "book",
    type: "consumable",
  },
  // Course unlocks (permanent)
  {
    id: "course_sports",
    name: "Sports Arena Pass",
    description: "Unlock the Sports-focused course",
    price: 1500,
    icon: "trophy",
    type: "course",
  },
  {
    id: "course_entertainment",
    name: "Hollywood Pass",
    description: "Unlock the Entertainment-focused course",
    price: 1500,
    icon: "star",
    type: "course",
  },
  {
    id: "course_science",
    name: "Lab Access Card",
    description: "Unlock the Science-focused course",
    price: 1500,
    icon: "potion",
    type: "course",
  },
];

// ============================================================================
// Achievements
// ============================================================================

export type AchievementId =
  | "first_blood"
  | "combo_5"
  | "combo_10"
  | "speed_demon"
  | "perfect_monster"
  | "survivor"
  | "gauntlet_complete"
  | "sports_complete"
  | "entertainment_complete"
  | "science_complete"
  | "forbidden_complete"
  | "class_warrior"
  | "class_paladin"
  | "class_mage"
  | "class_rogue"
  | "xp_1000"
  | "xp_5000"
  | "xp_10000"
  | "crit_streak_3"
  | "no_damage_run"
  | "all_classes";

export interface Achievement {
  id: AchievementId;
  name: string;
  description: string;
  icon: string;
  secret?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  // Combat achievements
  {
    id: "first_blood",
    name: "First Blood",
    description: "Defeat your first monster",
    icon: "sword",
  },
  { id: "combo_5", name: "Combo Master", description: "Reach a 5x combo", icon: "fire" },
  { id: "combo_10", name: "Unstoppable", description: "Reach a 10x combo", icon: "fire" },
  {
    id: "speed_demon",
    name: "Speed Demon",
    description: "Get 5 critical hits in a single run",
    icon: "lightning",
  },
  {
    id: "crit_streak_3",
    name: "Lightning Reflexes",
    description: "Get 3 critical hits in a row",
    icon: "lightning",
  },
  {
    id: "perfect_monster",
    name: "Flawless",
    description: "Defeat a monster without taking damage",
    icon: "shield",
  },
  {
    id: "no_damage_run",
    name: "Untouchable",
    description: "Complete a full run without taking damage",
    icon: "crown",
  },
  { id: "survivor", name: "Survivor", description: "Win a run with 5 HP or less", icon: "heart" },

  // Course completions
  {
    id: "gauntlet_complete",
    name: "Gauntlet Champion",
    description: "Complete The Gauntlet",
    icon: "skull",
  },
  {
    id: "sports_complete",
    name: "Sports Legend",
    description: "Complete Sports Arena",
    icon: "trophy",
  },
  {
    id: "entertainment_complete",
    name: "Hollywood Star",
    description: "Complete Hollywood Studio",
    icon: "star",
  },
  {
    id: "science_complete",
    name: "Mad Scientist",
    description: "Complete Science Lab",
    icon: "potion",
  },
  {
    id: "forbidden_complete",
    name: "Keeper of Secrets",
    description: "Complete the Forbidden Archives",
    icon: "magic",
    secret: true,
  },

  // Class achievements
  {
    id: "class_warrior",
    name: "Battle Hardened",
    description: "Win a run as Warrior",
    icon: "sword",
  },
  {
    id: "class_paladin",
    name: "Divine Champion",
    description: "Win a run as Paladin",
    icon: "heart",
  },
  { id: "class_mage", name: "Arcane Master", description: "Win a run as Mage", icon: "eye" },
  { id: "class_rogue", name: "Shadow Walker", description: "Win a run as Rogue", icon: "cloud" },
  {
    id: "all_classes",
    name: "Jack of All Trades",
    description: "Win a run with each class",
    icon: "crown",
  },

  // XP milestones
  { id: "xp_1000", name: "Knowledge Seeker", description: "Earn 1,000 total XP", icon: "star" },
  { id: "xp_5000", name: "Learned Scholar", description: "Earn 5,000 total XP", icon: "star" },
  {
    id: "xp_10000",
    name: "Grand Sage",
    description: "Earn 10,000 total XP — unlock Forbidden Archives!",
    icon: "magic",
  },
];

// ============================================================================
// Player Progress (persistent)
// ============================================================================

export interface PlayerProgress {
  xp: number;
  totalXpEarned: number;
  gamesPlayed: number;
  gamesWon: number;
  highestCombo: number;
  monstersDefeated: number;
  /** Unlocked course IDs */
  unlockedCourses: CourseId[];
  /** Purchased consumables available for next run */
  consumables: {
    extraLife: number;
    critBoost: number;
    comboShield: number;
    xpBoost: number;
  };
  /** Unlocked achievements */
  achievements: AchievementId[];
  /** Classes that have won a run */
  classWins: PlayerClass[];
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  xp: 0,
  totalXpEarned: 0,
  gamesPlayed: 0,
  gamesWon: 0,
  highestCombo: 0,
  monstersDefeated: 0,
  unlockedCourses: ["gauntlet"],
  consumables: {
    extraLife: 0,
    critBoost: 0,
    comboShield: 0,
    xpBoost: 0,
  },
  achievements: [],
  classWins: [],
};

export interface TriviaQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface DamageResult {
  baseDamage: number;
  comboBonus: number;
  criticalMultiplier: number;
  classBonus: number;
  rageBonus: number;
  totalDamage: number;
  isCritical: boolean;
  healed?: number;
  wasBattleCry?: boolean;
  manaSurge?: boolean;
}

// ============================================================================
// Actions
// ============================================================================

export type BattleAction =
  | { name: "answer"; data: { index: number } }
  | { name: "selectClass"; data: { playerClass: PlayerClass } }
  | { name: "selectCourse"; data: { courseId: CourseId } }
  | { name: "selectDifficulty"; data: { difficulty: Difficulty } }
  | { name: "useAbility" }
  | { name: "continue" }
  | { name: "startTutorial" }
  | { name: "skipTutorial" }
  | { name: "openShop" }
  | { name: "closeShop" }
  | { name: "openHowToPlay" }
  | { name: "closeHowToPlay" }
  | { name: "openAchievements" }
  | { name: "closeAchievements" }
  | { name: "buyItem"; data: { itemId: ShopItemId } }
  | { name: "useRevive" };

// ============================================================================
// State
// ============================================================================

export class KnowledgeKeepersState extends GameState {
  players: Player[] = [];

  // Player progress (loaded from playerContent)
  progress: PlayerProgress = { ...DEFAULT_PROGRESS };

  // Selected course for this run
  selectedCourse: CourseId | null = null;

  // Selected difficulty for this run
  selectedDifficulty: Difficulty | null = null;

  // Player stats
  playerHp = 100;
  playerMaxHp = 100;
  playerClass: PlayerClass | null = null;
  baseDamage = 10;

  // Ability tracking
  abilityUsesRemaining = 0;
  /** Warrior: next answer is guaranteed crit */
  battleCryActive = false;
  /** Rogue: next wrong answer deals no damage */
  smokeBombActive = false;
  /** Mage: indices of eliminated options (empty if none) */
  eliminatedOptionIndices: number[] = [];

  // Run consumables (activated for this run)
  hasExtraLife = false;
  extraLifeUsed = false;
  hasCritBoost = false;
  hasComboShield = false;
  comboShieldUsed = false;
  hasXpBoost = false;

  // XP earned this run
  xpEarnedThisRun = 0;

  // Achievement tracking for current run
  criticalHitsThisRun = 0;
  criticalHitStreak = 0;
  maxCriticalHitStreak = 0;
  damageTakenThisRun = 0;
  monstersDefeatedWithoutDamage = 0;
  damageThisMonster = 0;

  // Question tracking to prevent repeats (stores question text)
  askedQuestions: string[] = [];
  // Also track topics/subjects to prevent similar questions
  askedTopics: string[] = [];

  // Final boss specific tracking
  finalBossCategoryIndex = 0;
  finalBossQuestionsAsked: string[] = [];

  // Combat
  combo = 0;
  highestComboThisRun = 0;
  monstersDefeated = 0;
  currentMonster: Monster | null = null;

  // Current question
  currentQuestion: TriviaQuestion | null = null;
  questionStartedAt: number | null = null;
  lastAnswerCorrect: boolean | null = null;
  lastDamageResult: DamageResult | null = null;
  playerDamageTaken: number | null = null;

  // Game flow
  showTutorialChoice = true;
  showCourseSelection = false;
  showDifficultySelection = false;
  showClassSelection = false;
  showShop = false;
  showHowToPlay = false;
  showAchievements = false;
  showRevivePrompt = false;
  inTutorial = false;
  gameOver = false;
  victory = false;
}

// ============================================================================
// Client State
// ============================================================================

export interface KnowledgeKeepersClientState {
  // Player progress
  xp: number;
  totalXpEarned: number;
  unlockedCourses: CourseId[];
  consumables: PlayerProgress["consumables"];

  // Selected course and difficulty
  selectedCourse: CourseId | null;
  selectedDifficulty: Difficulty | null;

  // Run consumables active
  hasExtraLife: boolean;
  extraLifeUsed: boolean;
  hasCritBoost: boolean;
  hasComboShield: boolean;
  comboShieldUsed: boolean;
  hasXpBoost: boolean;
  xpEarnedThisRun: number;

  // Player
  playerHp: number;
  playerMaxHp: number;
  playerClass: PlayerClass | null;
  classInfo: ClassInfo | null;
  combo: number;
  monstersDefeated: number;

  // Ability
  abilityUsesRemaining: number;
  battleCryActive: boolean;
  smokeBombActive: boolean;
  eliminatedOptionIndices: number[];

  // Monster
  monster: {
    name: string;
    category: MonsterCategory;
    hp: number;
    maxHp: number;
  } | null;

  // Question
  question: string | null;
  options: string[] | null;
  questionStartedAt: number | null;

  // Feedback
  lastAnswerCorrect: boolean | null;
  lastDamageResult: DamageResult | null;
  playerDamageTaken: number | null;
  correctAnswerIndex: number | null;

  // Achievements
  achievements: AchievementId[];
  newAchievements: AchievementId[];

  // Flow
  showTutorialChoice: boolean;
  showCourseSelection: boolean;
  showDifficultySelection: boolean;
  showClassSelection: boolean;
  showShop: boolean;
  showHowToPlay: boolean;
  showAchievements: boolean;
  showRevivePrompt: boolean;
  inTutorial: boolean;
  gameOver: boolean;
  victory: boolean;
}
