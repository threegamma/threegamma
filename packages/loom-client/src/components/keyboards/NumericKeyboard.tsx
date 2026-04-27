import { DIGIT_GRID, digitStyles, KeyButton, KeyboardDisplay, styles } from "./shared";

interface NumericKeyboardProps {
  value: number | string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  canSubmit?: boolean;
  max?: number;
  disabled?: boolean;
  isLoading?: boolean;
  showDisplay?: boolean;
  placeholder?: string;
}

// Multi-digit number input with backspace/submit controls
export function NumericKeyboard({
  value,
  onChange,
  onSubmit,
  canSubmit,
  max,
  disabled,
  isLoading,
  showDisplay = false,
  placeholder = "—",
}: NumericKeyboardProps) {
  const strValue = String(value);
  const canSubmitDefault = strValue.length > 0 && !disabled && !isLoading;
  const effectiveCanSubmit = canSubmit ?? canSubmitDefault;

  const handleKey = (key: string) => {
    const newValue = strValue + key;
    const numValue = Number(newValue);

    if (max !== undefined && numValue > max) {
      return;
    }

    onChange(newValue);
  };

  const handleBackspace = () => {
    if (strValue.length <= 1) {
      onChange("");
    } else {
      onChange(strValue.slice(0, -1));
    }
  };

  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: "color-mix(in oklch, var(--game-background) 95%, var(--game-text))",
        padding: `${digitStyles.paddingY}px ${styles.paddingX}px`,
        gap: digitStyles.rowGap,
      }}
    >
      {showDisplay && <KeyboardDisplay value={strValue} placeholder={placeholder} centered />}

      {DIGIT_GRID.map((row, rowIndex) => (
        <div key={rowIndex} className="flex justify-center" style={{ gap: styles.keyGap }}>
          {row.map((key) => {
            if (key === "⌫") {
              return (
                <KeyButton
                  key={key}
                  onClick={handleBackspace}
                  disabled={disabled}
                  size="digit"
                  height={digitStyles.keyHeight}
                >
                  ⌫
                </KeyButton>
              );
            }
            if (key === "→") {
              return (
                <KeyButton
                  key={key}
                  onClick={onSubmit}
                  disabled={!effectiveCanSubmit}
                  size="digit"
                  height={digitStyles.keyHeight}
                  isLoading={isLoading}
                >
                  →
                </KeyButton>
              );
            }
            return (
              <KeyButton
                key={key}
                onClick={() => handleKey(key)}
                disabled={disabled}
                size="digit"
                height={digitStyles.keyHeight}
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
