import { useEffect, useRef } from "react";
import {
  KeyButton,
  KeyboardDisplay,
  LETTER_ROWS,
  type LetterState,
  NUMBER_ROW,
  styles,
} from "./shared";

interface AlphaKeyboardProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  maxLength?: number;
  isLoading?: boolean;
  letters?: Record<string, LetterState>;
  onKeyPress?: (key: string) => void;
  onBackspace?: () => void;
  canSubmit?: boolean;
  showDisplay?: boolean;
  placeholder?: string;
}

interface BaseAlphaKeyboardProps extends AlphaKeyboardProps {
  showNumbers?: boolean;
  showSpace?: boolean;
}

function BaseAlphaKeyboard({
  value,
  onChange,
  onSubmit,
  disabled,
  maxLength,
  isLoading,
  letters,
  showNumbers = false,
  showSpace = false,
  onKeyPress,
  onBackspace,
  canSubmit: canSubmitProp,
  showDisplay = false,
  placeholder = "Type here...",
}: BaseAlphaKeyboardProps) {
  const canType = !maxLength || value.length < maxLength;
  const canSubmitDefault = !!value.trim() && !disabled && !isLoading;
  const canSubmit = canSubmitProp ?? canSubmitDefault;

  const valueRef = useRef(value);
  const canSubmitRef = useRef(canSubmit);
  valueRef.current = value;
  canSubmitRef.current = canSubmit;

  const handleKey = (key: string) => {
    if (onKeyPress) {
      onKeyPress(key);
    } else if (canType) {
      onChange(value + key);
    }
  };

  const handleBackspace = () => {
    if (onBackspace) {
      onBackspace();
    } else {
      onChange(value.slice(0, -1));
    }
  };

  const handleSpace = () => {
    if (onKeyPress) {
      onKeyPress(" ");
    } else if (canType) {
      onChange(`${value} `);
    }
  };

  useEffect(() => {
    if (disabled || isLoading) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }

      const key = e.key;

      if (key === "Backspace") {
        e.preventDefault();
        if (onBackspace) {
          onBackspace();
        } else {
          onChange(valueRef.current.slice(0, -1));
        }
        return;
      }

      if (key === "Enter") {
        e.preventDefault();
        if (canSubmitRef.current) {
          onSubmit();
        }
        return;
      }

      if (key === " " && showSpace) {
        e.preventDefault();
        const canTypeNow = !maxLength || valueRef.current.length < maxLength;
        if (onKeyPress) {
          onKeyPress(" ");
        } else if (canTypeNow) {
          onChange(`${valueRef.current} `);
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(key)) {
        e.preventDefault();
        const canTypeNow = !maxLength || valueRef.current.length < maxLength;
        if (onKeyPress) {
          onKeyPress(key.toUpperCase());
        } else if (canTypeNow) {
          onChange(valueRef.current + key.toUpperCase());
        }
        return;
      }

      if (showNumbers && /^[0-9]$/.test(key)) {
        e.preventDefault();
        const canTypeNow = !maxLength || valueRef.current.length < maxLength;
        if (onKeyPress) {
          onKeyPress(key);
        } else if (canTypeNow) {
          onChange(valueRef.current + key);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    disabled,
    isLoading,
    maxLength,
    onChange,
    onSubmit,
    onKeyPress,
    onBackspace,
    showNumbers,
    showSpace,
  ]);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  const getLetterKeyProps = (key: string) => {
    const state = letters?.[key];
    const bgColor = state?.color;
    const textColor = state?.color ? "var(--game-contrast)" : undefined;
    return { bgColor, textColor, isDisabled: state?.disabled };
  };

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="flex flex-col outline-none"
      style={{
        backgroundColor: "color-mix(in oklch, var(--game-background) 95%, var(--game-text))",
        padding: `${styles.paddingY}px ${styles.paddingX}px`,
        gap: styles.rowGap,
      }}
    >
      {showDisplay && <KeyboardDisplay value={value} placeholder={placeholder} />}

      {/* Optional number row */}
      {showNumbers && (
        <div className="flex justify-center" style={{ gap: styles.keyGap }}>
          {NUMBER_ROW.map((key) => (
            <KeyButton key={key} onClick={() => handleKey(key)} disabled={disabled}>
              {key}
            </KeyButton>
          ))}
        </div>
      )}

      {/* Letter row 1: Q-P */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {LETTER_ROWS[0].map((key) => {
          const { bgColor, textColor, isDisabled } = getLetterKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => handleKey(key)}
              disabled={disabled || isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
      </div>

      {/* Letter row 2: A-L */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {LETTER_ROWS[1].map((key) => {
          const { bgColor, textColor, isDisabled } = getLetterKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => handleKey(key)}
              disabled={disabled || isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
      </div>

      {/* Letter row 3: Z-M with controls */}
      <div className="flex justify-center" style={{ gap: styles.keyGap }}>
        {!showSpace && (
          <KeyButton onClick={onSubmit} disabled={!canSubmit} size="control" isLoading={isLoading}>
            →
          </KeyButton>
        )}
        {LETTER_ROWS[2].map((key) => {
          const { bgColor, textColor, isDisabled } = getLetterKeyProps(key);
          return (
            <KeyButton
              key={key}
              onClick={() => handleKey(key)}
              disabled={disabled || isDisabled}
              backgroundColor={bgColor}
              textColor={textColor}
            >
              {key}
            </KeyButton>
          );
        })}
        <KeyButton onClick={handleBackspace} disabled={disabled} size="control">
          ⌫
        </KeyButton>
      </div>

      {/* Control row with space bar (only when showSpace is true) */}
      {showSpace && (
        <div className="flex justify-center" style={{ gap: styles.keyGap }}>
          <KeyButton onClick={handleSpace} disabled={disabled} size="space">
            Space
          </KeyButton>
          <KeyButton onClick={onSubmit} disabled={!canSubmit} size="control" isLoading={isLoading}>
            →
          </KeyButton>
        </div>
      )}
    </div>
  );
}

// Letters only with backspace/submit
export function AlphaKeyboard(props: AlphaKeyboardProps) {
  return <BaseAlphaKeyboard {...props} />;
}

// Letters + space bar with backspace/submit
export function AlphaSpaceKeyboard(props: AlphaKeyboardProps) {
  return <BaseAlphaKeyboard {...props} showSpace />;
}

// Letters + numbers + space bar with backspace/submit
export function AlphanumericKeyboard(props: AlphaKeyboardProps) {
  return <BaseAlphaKeyboard {...props} showNumbers showSpace />;
}
