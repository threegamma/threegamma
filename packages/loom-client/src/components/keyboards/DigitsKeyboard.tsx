import { type DigitState, digitStyles, KeyButton, styles } from "./shared";

interface DigitsKeyboardProps {
  digits: Record<string, DigitState>;
  onSelect: (digit: string) => void;
  disabled?: boolean;
}

// Single digit selection grid (no delete/submit controls)
export function DigitsKeyboard({
  digits,
  onSelect,
  disabled: globalDisabled,
}: DigitsKeyboardProps) {
  const getKeyProps = (key: string) => {
    const state = digits[key];
    const isDisabled = globalDisabled || state?.disabled;
    const bgColor = state?.color;
    const textColor = state?.color ? "var(--game-contrast)" : undefined;
    return { isDisabled, bgColor, textColor };
  };

  const digitOnly = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    ["", "0", ""],
  ];

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: "color-mix(in oklch, var(--game-background) 95%, var(--game-text))",
        padding: `${digitStyles.paddingY}px ${styles.paddingX}px`,
        gap: digitStyles.rowGap,
      }}
    >
      {digitOnly.map((row, rowIndex) => (
        <div key={rowIndex} className="flex justify-center" style={{ gap: styles.keyGap }}>
          {row.map((key, keyIndex) => {
            if (key === "") {
              return (
                <div
                  key={keyIndex}
                  style={{ width: "calc(33.33% - 4px)", height: digitStyles.keyHeight }}
                />
              );
            }
            const { isDisabled, bgColor, textColor } = getKeyProps(key);
            return (
              <KeyButton
                key={key}
                onClick={() => onSelect(key)}
                disabled={isDisabled}
                size="digit"
                height={digitStyles.keyHeight}
                backgroundColor={bgColor}
                textColor={textColor}
              >
                {key}
              </KeyButton>
            );
          })}
        </div>
      ))}
    </div>
  );
}
