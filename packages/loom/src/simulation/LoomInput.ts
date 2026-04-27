import type { IconKey } from "../sdk/core/Icons";

// =============================================================================
// Input Option Types
// =============================================================================

/** Base properties shared by all input options */
interface LoomInputOptionBase {
  /** Unique identifier for this option */
  id: string;
  /** Whether this option is disabled (shown but not selectable) */
  disabled?: boolean;
  /** Whether this option is visually selected (for toggle-style buttons) */
  selected?: boolean;
}

/** Option with a required label (icon optional) */
interface LoomInputOptionWithLabel extends LoomInputOptionBase {
  /** Display text for this option */
  label: string;
  /** Optional icon from the Icons constant */
  icon?: IconKey;
}

/** Icon-only button */
interface LoomInputOptionWithIcon extends LoomInputOptionBase {
  /** Icon from the Icons constant */
  icon: IconKey;
}

/**
 * A single option within an options input.
 * Must have at least a label or an icon.
 */
export type LoomInputOption = LoomInputOptionWithLabel | LoomInputOptionWithIcon;

// =============================================================================
// Input Base
// =============================================================================

/**
 * Base properties shared by all input types.
 */
interface LoomInputBase {
  /** Unique identifier for this input */
  id: string;
  /** Which player can provide this input. Undefined = current player. */
  playerId?: number;
  /** Tutorial hint explaining what this input does */
  hint?: string;
}

// =============================================================================
// Options Input Types
// =============================================================================

/** Base properties for options input */
interface LoomOptionsInputBase extends LoomInputBase {
  type: "options";
}

/** Options input with at least a primary button */
interface LoomOptionsInputWithPrimary extends LoomOptionsInputBase {
  /** Primary action button (solid background, main action) */
  primary: LoomInputOption;
  /** Secondary action buttons (light background, supporting actions) */
  secondary?: LoomInputOption[];
}

/** Options input with at least secondary buttons (no primary) */
interface LoomOptionsInputWithSecondary extends LoomOptionsInputBase {
  /** Primary action button is optional when secondary is provided */
  primary?: LoomInputOption;
  /** Secondary action buttons (light background, supporting actions) */
  secondary: LoomInputOption[];
}

/**
 * Options input - select from predefined choices.
 *
 * Must have at least a primary button or secondary buttons (or both).
 *
 * @example Primary only - main submit action
 * ```typescript
 * {
 *   type: "options",
 *   id: "submit",
 *   primary: { id: "submit", label: "Submit" },
 *   playerId,
 * }
 * ```
 *
 * @example Secondary only - supporting actions
 * ```typescript
 * {
 *   type: "options",
 *   id: "actions",
 *   secondary: [
 *     { id: "skip", label: "Skip" },
 *     { id: "shuffle", icon: "shuffle" },
 *   ],
 *   playerId,
 * }
 * ```
 *
 * @example Both - main action with secondary options
 * ```typescript
 * {
 *   type: "options",
 *   id: "turn",
 *   primary: { id: "submit", label: "Submit" },
 *   secondary: [
 *     { id: "back", icon: "arrowLeft" },
 *   ],
 *   playerId,
 * }
 * ```
 */
export type LoomOptionsInput = LoomOptionsInputWithPrimary | LoomOptionsInputWithSecondary;

/**
 * Per-letter state for letters/digits inputs.
 */
export interface LoomLetterState {
  /** Custom color for this letter (omit = theme primary for available, gray for disabled) */
  color?: string;
  /** Whether this letter can be tapped (default: true) */
  disabled?: boolean;
}

/**
 * Text input - free text entry.
 *
 * @example Trivia answer (single word)
 * ```typescript
 * {
 *   type: "text",
 *   id: "answer",
 *   placeholder: "Type your answer...",
 *   keyboard: "alpha",
 *   playerId,
 * }
 * ```
 */
export interface LoomTextInput extends LoomInputBase {
  type: "text";
  /** Placeholder text shown in empty input */
  placeholder?: string;
  /** Maximum character length */
  maxLength?: number;
  /** Per-letter keyboard states for color coding */
  letters?: Record<string, LoomLetterState>;
  /**
   * Keyboard variant - must be chosen based on the game's input requirements:
   * - "alpha" - letters only, no space bar (e.g., Wordle, single-word answers)
   * - "alpha-space" - letters with space bar (e.g., phrases, multi-word answers)
   * - "alphanumeric" - letters + number row, no space bar (e.g., codes, usernames)
   * - "alphanumeric-space" - letters + number row with space bar (e.g., freeform text)
   */
  keyboard: "alpha" | "alpha-space" | "alphanumeric" | "alphanumeric-space";
  /** Component IDs to fill with keystrokes (in order). When present, hides text box. */
  targetIds?: string[];
}

/**
 * Number input - numeric entry.
 *
 * @example Bidding with dynamic max
 * ```typescript
 * {
 *   type: "number",
 *   id: "bid",
 *   min: 1,
 *   max: state.playerCoins.get(playerId),
 *   step: 1,
 *   playerId,
 * }
 * ```
 */
export interface LoomNumberInput extends LoomInputBase {
  type: "number";
  /** Minimum allowed value */
  min?: number;
  /** Maximum allowed value */
  max?: number;
  /** Step increment (e.g., 1 for integers, 0.5 for halves) */
  step?: number;
}

/**
 * Letters input - QWERTY keyboard for letter selection.
 *
 * Renders as a keyboard layout with per-letter color coding.
 * Letters not specified in the `letters` map are available (theme primary, tappable).
 *
 * @example Hangman with correct/wrong tracking
 * ```typescript
 * {
 *   type: "letters",
 *   id: "guess_letter",
 *   letters: {
 *     A: { color: "#22c55e", disabled: true },  // green, correct
 *     B: { color: "#ef4444", disabled: true },  // red, wrong
 *     // C-Z not specified = available
 *   },
 *   playerId,
 * }
 * ```
 */
export interface LoomLettersInput extends LoomInputBase {
  type: "letters";
  /** Per-letter state. Unspecified letters are available. */
  letters: Record<string, LoomLetterState>;
}

/**
 * Digits input - numpad for digit selection.
 *
 * Renders as a 0-9 grid with per-digit color coding.
 * Digits not specified in the `digits` map are available (theme primary, tappable).
 *
 * @example Code-breaking game
 * ```typescript
 * {
 *   type: "digits",
 *   id: "guess_digit",
 *   digits: {
 *     "1": { color: "#22c55e", disabled: true },  // correct
 *     "5": { color: "#ef4444", disabled: true },  // wrong
 *   },
 *   playerId,
 * }
 * ```
 */
export interface LoomDigitsInput extends LoomInputBase {
  type: "digits";
  /** Per-digit state. Unspecified digits are available. */
  digits: Record<string, LoomLetterState>;
}

/**
 * Multi-select input - select multiple game objects before submitting.
 *
 * Unlike actions that fire immediately, multi-select accumulates selections
 * client-side and submits them all at once. Perfect for Connections-style games.
 *
 * @example Connections-style 4-word selection
 * ```typescript
 * {
 *   type: "multi-select",
 *   id: "guess",
 *   targetIds: state.words.filter(w => !w.solved).map(w => w.id),
 *   count: 4,
 *   prompt: "Select 4 words",
 *   playerId,
 * }
 * ```
 *
 * @example Select 2-4 cards
 * ```typescript
 * {
 *   type: "multi-select",
 *   id: "discard",
 *   targetIds: state.hand.map(c => c.id),
 *   min: 2,
 *   max: 4,
 *   playerId,
 * }
 * ```
 */
export interface LoomMultiSelectInput extends LoomInputBase {
  type: "multi-select";
  /** Component IDs that can be selected */
  targetIds: string[];
  /** Exact count required (exclusive with min/max) */
  count?: number;
  /** Minimum selections required */
  min?: number;
  /** Maximum selections allowed */
  max?: number;
  /** Prompt text shown above the submit button */
  prompt: string;
}

/**
 * Player input - deferred data collection.
 *
 * Unlike actions (which fire immediately on tap), inputs gather data from
 * the player and submit it as a batch. The data source varies by type:
 * - `options`: select from buttons
 * - `text`: keyboard entry (free text)
 * - `number`: numeric entry
 * - `letters`/`digits`: tap keyboard keys
 * - `multi-select`: tap game objects
 *
 * All inputs flow through `onEvent()` with the collected value.
 *
 * **When to use Action instead:**
 * - Immediate effect needed (tap → state change)
 * - Single object interaction (play card, mark space)
 *
 * **Framework behavior:**
 * - Inputs appear in the input area at bottom of screen
 * - Multiple inputs can be shown simultaneously
 * - Each input has a unique `id` for handling in `onEvent()`
 *
 * **Patterns:**
 * - Single-option `options` input acts as a button
 * - Multiple inputs allow concurrent choices (e.g., "Get clue" button + text field)
 *
 * @example
 * ```typescript
 * // Options: Suit selection after playing an 8 (all secondary buttons)
 * {
 *   type: "options",
 *   id: "select_suit",
 *   secondary: [
 *     { id: "hearts", label: "Hearts", icon: "suitHearts" },
 *     { id: "diamonds", label: "Diamonds", icon: "suitDiamonds" },
 *     { id: "clubs", label: "Clubs", icon: "suitClubs" },
 *     { id: "spades", label: "Spades", icon: "suitSpades" },
 *   ],
 *   playerId: 1,
 * }
 *
 * // Primary button for main action
 * {
 *   type: "options",
 *   id: "submit",
 *   primary: { id: "submit", label: "Submit Answer" },
 *   playerId: 1,
 * }
 *
 * // Text: Trivia answer (phrase allowed)
 * {
 *   type: "text",
 *   id: "submit_answer",
 *   placeholder: "Enter answer...",
 *   keyboard: "alpha-space",
 *   playerId: 1,
 * }
 *
 * // Number: Bidding
 * {
 *   type: "number",
 *   id: "place_bid",
 *   min: 1,
 *   max: 100,
 *   step: 1,
 *   playerId: 1,
 * }
 *
 * // Multi-select: Connections-style batch selection
 * {
 *   type: "multi-select",
 *   id: "guess",
 *   targetIds: unsolvedWords.map(w => w.id),
 *   count: 4,
 *   playerId: 1,
 * }
 * ```
 *
 * @see onAction in Phase for immediate interactions
 */
export type LoomInput =
  | LoomOptionsInput
  | LoomTextInput
  | LoomNumberInput
  | LoomLettersInput
  | LoomDigitsInput
  | LoomMultiSelectInput;

/**
 * Value types that can be submitted from an input.
 * - string: text, options, letters
 * - number: numeric inputs
 * - string[]: multi-select inputs
 */
export type LoomInputValue = string | number | string[];
