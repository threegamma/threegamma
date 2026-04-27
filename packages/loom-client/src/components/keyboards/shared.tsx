import type { ReactNode } from "react";

export const styles = {
  keyHeight: 41,
  borderRadius: 9,
  borderWidth: 0.75,
  fontSize: 15,
  fontWeight: 300,
  rowGap: 4,
  keyGap: 3,
  paddingX: 8,
  paddingY: 8,
};

export const digitStyles = {
  keyHeight: 34,
  rowGap: 3,
  paddingY: 5,
};

export const LETTER_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

export const NUMBER_ROW = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

export const DIGIT_GRID = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["→", "0", "⌫"],
];

export type KeySize = "standard" | "control" | "space" | "digit";

export interface LetterState {
  color?: string;
  disabled?: boolean;
}

export interface DigitState {
  color?: string;
  disabled?: boolean;
}

interface KeyButtonProps {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  size?: KeySize;
  isLoading?: boolean;
  backgroundColor?: string;
  textColor?: string;
  height?: number;
}

export function KeyButton({
  children,
  onClick,
  disabled,
  size = "standard",
  isLoading,
  backgroundColor,
  textColor,
  height,
}: KeyButtonProps) {
  const flexValue = size === "space" ? 6 : size === "control" ? 1.8 : size === "digit" ? "none" : 1;
  const widthStyle =
    size === "digit" ? { width: "calc(33.33% - 4px)" } : { flex: flexValue, minWidth: 0 };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center justify-center active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
      style={{
        height: height ?? styles.keyHeight,
        ...widthStyle,
        backgroundColor: backgroundColor ?? "var(--game-background)",
        color: textColor ?? "var(--game-text)",
        border: `${styles.borderWidth}px solid var(--game-border)`,
        borderRadius: styles.borderRadius,
        fontSize: styles.fontSize,
        fontWeight: styles.fontWeight,
        fontFamily: "SF Pro Display, system-ui, sans-serif",
      }}
    >
      {isLoading ? (
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          role="status"
        />
      ) : (
        children
      )}
    </button>
  );
}

interface KeyboardDisplayProps {
  value: string;
  placeholder?: string;
  centered?: boolean;
}

export function KeyboardDisplay({
  value,
  placeholder = "",
  centered = false,
}: KeyboardDisplayProps) {
  return (
    <div
      className={`rounded-xl px-4 py-2 flex items-center mb-2 ${centered ? "justify-center" : ""}`}
      style={{
        backgroundColor: "var(--game-background)",
        border: "2px solid var(--game-border)",
        minHeight: 40,
      }}
    >
      <span
        style={{
          fontSize: centered ? 22 : 16,
          fontWeight: centered ? 600 : 400,
          color: value ? "var(--game-text)" : "var(--game-text-muted)",
        }}
      >
        {value || placeholder}
      </span>
    </div>
  );
}
