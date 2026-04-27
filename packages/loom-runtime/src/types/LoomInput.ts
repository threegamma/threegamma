/** Base properties shared by all input options */
interface LoomInputOptionBase {
  id: string;
  disabled?: boolean;
}

/** Option with a required label (icon optional) */
interface LoomInputOptionWithLabel extends LoomInputOptionBase {
  label: string;
  icon?: string;
}

/** Icon-only button */
interface LoomInputOptionWithIcon extends LoomInputOptionBase {
  icon: string;
}

/** Must have at least a label or an icon */
export type LoomInputOption = LoomInputOptionWithLabel | LoomInputOptionWithIcon;

/**
 * Base properties shared by all input types.
 */
interface LoomInputBase {
  id: string;
  playerId?: number;
}

/**
 * Per-letter state for letters/digits inputs.
 */
export interface LoomLetterState {
  color?: string;
  disabled?: boolean;
}

/** Base properties for options input */
interface LoomOptionsInputBase extends LoomInputBase {
  type: "options";
}

/** Options input with at least a primary button */
interface LoomOptionsInputWithPrimary extends LoomOptionsInputBase {
  primary: LoomInputOption;
  secondary?: LoomInputOption[];
}

/** Options input with at least secondary buttons (no primary) */
interface LoomOptionsInputWithSecondary extends LoomOptionsInputBase {
  primary?: LoomInputOption;
  secondary: LoomInputOption[];
}

/** Must have at least primary or secondary */
export type LoomOptionsInput = LoomOptionsInputWithPrimary | LoomOptionsInputWithSecondary;

/**
 * Text input - free text entry.
 */
export interface LoomTextInput extends LoomInputBase {
  type: "text";
  placeholder?: string;
  maxLength?: number;
  letters?: Record<string, LoomLetterState>;
  keyboard: "alpha" | "alpha-space" | "alphanumeric" | "alphanumeric-space";
  targetIds?: string[];
}

/**
 * Number input - numeric entry.
 */
export interface LoomNumberInput extends LoomInputBase {
  type: "number";
  min?: number;
  max?: number;
  step?: number;
}

/**
 * Letters input - QWERTY keyboard for letter selection.
 */
export interface LoomLettersInput extends LoomInputBase {
  type: "letters";
  letters: Record<string, LoomLetterState>;
}

/**
 * Digits input - numpad for digit selection.
 */
export interface LoomDigitsInput extends LoomInputBase {
  type: "digits";
  digits: Record<string, LoomLetterState>;
}

/**
 * Multi-select input - select multiple game objects before submitting.
 */
export interface LoomMultiSelectInput extends LoomInputBase {
  type: "multi-select";
  targetIds: string[];
  count?: number;
  min?: number;
  max?: number;
  prompt: string;
}

/**
 * Player input - deferred data collection.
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
 */
export type LoomInputValue = string | number | string[];
