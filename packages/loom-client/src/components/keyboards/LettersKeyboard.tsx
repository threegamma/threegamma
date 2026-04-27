import { KeyButton, LETTER_ROWS, type LetterState, styles } from "./shared";

interface LettersKeyboardProps {
  letters: Record<string, LetterState>;
  onSelect: (letter: string) => void;
  disabled?: boolean;
}

// Single letter selection grid (no delete/submit controls)
export function LettersKeyboard({
  letters,
  onSelect,
  disabled: globalDisabled,
}: LettersKeyboardProps) {
  const getKeyProps = (key: string) => {
    const state = letters[key];
    const isDisabled = globalDisabled || state?.disabled;
    const bgColor = state?.color;
    const textColor = state?.color ? "var(--game-contrast)" : undefined;
    return { isDisabled, bgColor, textColor };
  };

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: "color-mix(in oklch, var(--game-background) 95%, var(--game-text))",
        padding: `${styles.paddingY}px ${styles.paddingX}px`,
        gap: styles.rowGap,
      }}
    >
      {/* Row 1: Q-P (10 keys) */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {LETTER_ROWS[0].map((key) => {
          const { isDisabled, bgColor, textColor } = getKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => onSelect(key)}
              disabled={isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
      </div>

      {/* Row 2: A-L (9 keys) */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {LETTER_ROWS[1].map((key) => {
          const { isDisabled, bgColor, textColor } = getKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => onSelect(key)}
              disabled={isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
      </div>

      {/* Row 3: Z-M (7 keys) */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {LETTER_ROWS[2].map((key) => {
          const { isDisabled, bgColor, textColor } = getKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => onSelect(key)}
              disabled={isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
      </div>
    </div>
  );
}
