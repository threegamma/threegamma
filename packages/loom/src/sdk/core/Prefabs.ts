/**
 * Prefab Asset Library
 *
 * Predefined assets available to all games.
 * Use prefab assets when they match your needs, or define custom assetIds.
 */

import type { AssetSet } from "./Assets";

// =============================================================================
// PREFAB SET IDS
// =============================================================================

/** Available prefab asset sets. */
export const Prefabs = {
  /** Standard 52-card deck with card back */
  STANDARD_PLAYING_CARDS: "standard-playing-cards",

  /** Common game icons (hearts, stars, arrows, etc.) */
  COMMON_ICONS: "common-icons",

  /** Quiz/answer sounds: success chime and error buzz */
  SOUNDS_QUIZ: "sounds-quiz",

  /** Card game sounds: flip, deal, shuffle, place */
  SOUNDS_CARD_ACTIONS: "sounds-card-actions",

  /** Game completion sounds: win fanfare and loss */
  SOUNDS_GAME_END: "sounds-game-end",

  /** Scoring sounds: coin collect and level up */
  SOUNDS_POINTS: "sounds-points",

  /** Dice sounds: dice roll */
  SOUNDS_DICE: "sounds-dice",

  /** Board/piece sounds: piece move and tile place */
  SOUNDS_BOARD: "sounds-board",
} as const;

export type PrefabSetId = (typeof Prefabs)[keyof typeof Prefabs];

// =============================================================================
// STANDARD ASSET IDS
// =============================================================================

export const StandardAssets = {
  /** Card back - used by all card components by default */
  CARD_BACK: "card-back",
} as const;

// =============================================================================
// ASSET SET DEFINITIONS
// =============================================================================

/** Common game icons with type-safe icon references. */
export const commonIcons: AssetSet = {
  id: Prefabs.COMMON_ICONS,
  name: "Common Icons",
  description: "Frequently used game icons",

  icons: {
    // Status
    heart: { description: "Full heart (life/health)", iconKey: "heart" },
    heartEmpty: { description: "Empty heart", iconKey: "heartEmpty" },
    star: { description: "Star (rating/favorite)", iconKey: "star" },
    starEmpty: { description: "Empty star", iconKey: "starEmpty" },
    check: { description: "Checkmark (correct/success)", iconKey: "check" },
    x: { description: "X mark (wrong/error)", iconKey: "x" },
    warning: { description: "Warning/caution", iconKey: "warning" },

    // Game
    trophy: { description: "Trophy (winner)", iconKey: "trophy" },
    medal: { description: "Medal (achievement)", iconKey: "medal" },
    crown: { description: "Crown (leader/king)", iconKey: "crown" },
    target: { description: "Target/bullseye", iconKey: "target" },
    dice: { description: "Dice", iconKey: "dice" },
    clock: { description: "Clock (timer)", iconKey: "clock" },
    hourglass: { description: "Hourglass (time)", iconKey: "hourglass" },

    // Action
    play: { description: "Play button", iconKey: "play" },
    pause: { description: "Pause button", iconKey: "pause" },
    refresh: { description: "Refresh/restart", iconKey: "refresh" },
    lock: { description: "Locked", iconKey: "lock" },
    unlock: { description: "Unlocked", iconKey: "unlock" },

    // Navigation
    arrowUp: { description: "Arrow up", iconKey: "arrowUp" },
    arrowDown: { description: "Arrow down", iconKey: "arrowDown" },
    arrowLeft: { description: "Arrow left", iconKey: "arrowLeft" },
    arrowRight: { description: "Arrow right", iconKey: "arrowRight" },
    question: { description: "Question mark", iconKey: "question" },
    info: { description: "Information", iconKey: "info" },
    lightbulb: { description: "Hint/idea", iconKey: "lightbulb" },

    // Card suits
    suitHearts: { description: "Hearts suit", iconKey: "suitHearts" },
    suitDiamonds: { description: "Diamonds suit", iconKey: "suitDiamonds" },
    suitClubs: { description: "Clubs suit", iconKey: "suitClubs" },
    suitSpades: { description: "Spades suit", iconKey: "suitSpades" },

    // Misc
    coin: { description: "Coin (currency/points)", iconKey: "coin" },
    robot: { description: "Robot (AI/bot)", iconKey: "robot" },
    rocket: { description: "Rocket (launch/start)", iconKey: "rocket" },
    party: { description: "Party (celebration)", iconKey: "party" },
    sad: { description: "Sad face (defeat)", iconKey: "sad" },
    handshake: { description: "Handshake (draw/deal)", iconKey: "handshake" },
    skull: { description: "Skull (eliminated)", iconKey: "skull" },
    door: { description: "Door (exit/quit)", iconKey: "door" },
  },
};

/**
 * Standard 52-card deck.
 * Asset IDs follow pattern: `{rank}-{suit}` (e.g., "a-hearts", "10-spades", "j-clubs")
 */
export const standardPlayingCards: AssetSet = {
  id: Prefabs.STANDARD_PLAYING_CARDS,
  name: "Standard Playing Cards",
  description: "52-card deck with traditional suits",

  images: {
    // Hearts
    "2-hearts": { description: "2 of Hearts" },
    "3-hearts": { description: "3 of Hearts" },
    "4-hearts": { description: "4 of Hearts" },
    "5-hearts": { description: "5 of Hearts" },
    "6-hearts": { description: "6 of Hearts" },
    "7-hearts": { description: "7 of Hearts" },
    "8-hearts": { description: "8 of Hearts" },
    "9-hearts": { description: "9 of Hearts" },
    "10-hearts": { description: "10 of Hearts" },
    "j-hearts": { description: "Jack of Hearts" },
    "q-hearts": { description: "Queen of Hearts" },
    "k-hearts": { description: "King of Hearts" },
    "a-hearts": { description: "Ace of Hearts" },

    // Diamonds
    "2-diamonds": { description: "2 of Diamonds" },
    "3-diamonds": { description: "3 of Diamonds" },
    "4-diamonds": { description: "4 of Diamonds" },
    "5-diamonds": { description: "5 of Diamonds" },
    "6-diamonds": { description: "6 of Diamonds" },
    "7-diamonds": { description: "7 of Diamonds" },
    "8-diamonds": { description: "8 of Diamonds" },
    "9-diamonds": { description: "9 of Diamonds" },
    "10-diamonds": { description: "10 of Diamonds" },
    "j-diamonds": { description: "Jack of Diamonds" },
    "q-diamonds": { description: "Queen of Diamonds" },
    "k-diamonds": { description: "King of Diamonds" },
    "a-diamonds": { description: "Ace of Diamonds" },

    // Clubs
    "2-clubs": { description: "2 of Clubs" },
    "3-clubs": { description: "3 of Clubs" },
    "4-clubs": { description: "4 of Clubs" },
    "5-clubs": { description: "5 of Clubs" },
    "6-clubs": { description: "6 of Clubs" },
    "7-clubs": { description: "7 of Clubs" },
    "8-clubs": { description: "8 of Clubs" },
    "9-clubs": { description: "9 of Clubs" },
    "10-clubs": { description: "10 of Clubs" },
    "j-clubs": { description: "Jack of Clubs" },
    "q-clubs": { description: "Queen of Clubs" },
    "k-clubs": { description: "King of Clubs" },
    "a-clubs": { description: "Ace of Clubs" },

    // Spades
    "2-spades": { description: "2 of Spades" },
    "3-spades": { description: "3 of Spades" },
    "4-spades": { description: "4 of Spades" },
    "5-spades": { description: "5 of Spades" },
    "6-spades": { description: "6 of Spades" },
    "7-spades": { description: "7 of Spades" },
    "8-spades": { description: "8 of Spades" },
    "9-spades": { description: "9 of Spades" },
    "10-spades": { description: "10 of Spades" },
    "j-spades": { description: "Jack of Spades" },
    "q-spades": { description: "Queen of Spades" },
    "k-spades": { description: "King of Spades" },
    "a-spades": { description: "Ace of Spades" },

    // Card back
    [StandardAssets.CARD_BACK]: { description: "Card back design" },
  },
};

// =============================================================================
// SOUND ASSET SET DEFINITIONS
// =============================================================================

/** Quiz/answer feedback sounds for trivia and quiz games. */
export const soundsQuizFeedback = {
  id: Prefabs.SOUNDS_QUIZ,
  name: "Quiz Feedback Sounds",
  description: "Success and error sounds for quiz/answer validation",
  sounds: {
    chime: { description: "Success chime for correct answers" },
    buzz: { description: "Error buzz for wrong answers" },
  },
} satisfies AssetSet;

/** Card game action sounds. */
export const soundsCardActions = {
  id: Prefabs.SOUNDS_CARD_ACTIONS,
  name: "Card Action Sounds",
  description: "Sounds for card game interactions",
  sounds: {
    "card-flip": { description: "Card flipping over" },
    "card-deal": { description: "Multiple cards being dealt" },
    "card-deal-1-card": { description: "Single card being dealt" },
    "card-shuffle": { description: "Deck shuffling" },
    "card-place": { description: "Card placed on table" },
  },
} satisfies AssetSet;

/** Game completion sounds. */
export const soundsGameEnd = {
  id: Prefabs.SOUNDS_GAME_END,
  name: "Game End Sounds",
  description: "Victory and defeat sounds",
  sounds: {
    "win-fanfare": { description: "Victory fanfare" },
    "lose-sound": { description: "Game over / loss sound" },
  },
} satisfies AssetSet;

/** Scoring and reward sounds. */
export const soundsPoints = {
  id: Prefabs.SOUNDS_POINTS,
  name: "Points Sounds",
  description: "Sounds for scoring and rewards",
  sounds: {
    "coin-collect": { description: "Points earned / coin collected" },
    "level-up": { description: "Level complete / achievement unlocked" },
  },
} satisfies AssetSet;

/** Dice sounds. */
export const soundsDice = {
  id: Prefabs.SOUNDS_DICE,
  name: "Dice Sounds",
  description: "Dice rolling sounds",
  sounds: {
    "dice-roll": { description: "Dice rolling on table" },
  },
} satisfies AssetSet;

/** Board game piece sounds. */
export const soundsBoard = {
  id: Prefabs.SOUNDS_BOARD,
  name: "Board Sounds",
  description: "Sounds for board game pieces",
  sounds: {
    "piece-move": { description: "Game piece moving" },
    "tile-place": { description: "Tile placed on board" },
  },
} satisfies AssetSet;

// =============================================================================
// ASSET SET REGISTRY
// =============================================================================

/** Union of all built-in sound slugs across prefab sound sets. */
export type SoundSlug =
  | keyof typeof soundsQuizFeedback.sounds
  | keyof typeof soundsCardActions.sounds
  | keyof typeof soundsGameEnd.sounds
  | keyof typeof soundsPoints.sounds
  | keyof typeof soundsDice.sounds
  | keyof typeof soundsBoard.sounds;

/** All available prefab asset sets. */
export const PREFAB_ASSET_SETS: Record<PrefabSetId, AssetSet> = {
  // Image sets
  [Prefabs.COMMON_ICONS]: commonIcons,
  [Prefabs.STANDARD_PLAYING_CARDS]: standardPlayingCards,

  // Sound sets
  [Prefabs.SOUNDS_QUIZ]: soundsQuizFeedback,
  [Prefabs.SOUNDS_CARD_ACTIONS]: soundsCardActions,
  [Prefabs.SOUNDS_GAME_END]: soundsGameEnd,
  [Prefabs.SOUNDS_POINTS]: soundsPoints,
  [Prefabs.SOUNDS_DICE]: soundsDice,
  [Prefabs.SOUNDS_BOARD]: soundsBoard,
};
