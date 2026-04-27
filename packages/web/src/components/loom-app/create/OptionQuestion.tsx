import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G"];

interface OptionQuestionProps {
  number: number;
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  onContinueCustom?: (value: string) => void;
}

export function OptionQuestion({
  number,
  label,
  options,
  value,
  onChange,
  onContinueCustom,
}: OptionQuestionProps) {
  const isKnownOption = options.some((o) => o.value === value);
  const isCustom = value !== "" && !isKnownOption;
  const [showOther, setShowOther] = useState(isCustom);
  const [customInput, setCustomInput] = useState(isCustom ? value : "");
  const otherLetterIdx = options.length;

  const handleSelectOption = (optionValue: string) => {
    onChange(optionValue);
    setShowOther(false);
    setCustomInput("");
  };

  const handleCustomChange = (text: string) => {
    setCustomInput(text);
    onChange(text);
  };

  const submitCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed || !onContinueCustom) return;
    onContinueCustom(trimmed);
  };

  return (
    <div className="border-t border-white/10 first:border-t-0 p-3 space-y-2">
      <div className="flex gap-2 text-sm">
        <span className="font-semibold text-white">{number}.</span>
        <span className="text-white">{label}</span>
      </div>
      <div className="space-y-1 pl-5">
        {options.map((option, idx) => {
          const isSelected = option.value === value;
          return (
            <Button
              key={option.value}
              type="button"
              variant="ghost"
              onClick={() => handleSelectOption(option.value)}
              className={cn(
                "group flex h-auto min-h-0 w-full items-center justify-start gap-2 rounded px-0 py-1 text-left text-sm font-normal shadow-none transition-colors hover:bg-transparent dark:hover:bg-transparent",
                isSelected ? "text-white hover:text-white" : "text-white/50 hover:text-white/80",
                "focus-visible:ring-white/40",
              )}
            >
              <span
                className={cn(
                  "w-5 h-5 flex items-center justify-center rounded text-xs font-medium border shrink-0",
                  isSelected
                    ? "bg-(--brand-secondary-hex) border-(--brand-secondary-hex) text-brand-primary"
                    : "border-white/20 group-hover:border-white/40",
                )}
              >
                {OPTION_LETTERS[idx]}
              </span>
              <span className={isSelected ? "font-medium" : ""}>{option.label}</span>
            </Button>
          );
        })}

        {showOther || isCustom ? (
          <div className="space-y-2 py-1">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "w-5 h-5 flex items-center justify-center rounded text-xs font-medium border shrink-0",
                  isCustom && customInput.trim()
                    ? "bg-(--brand-secondary-hex) border-(--brand-secondary-hex) text-brand-primary"
                    : "border-white/20",
                )}
              >
                {OPTION_LETTERS[otherLetterIdx]}
              </span>
              <input
                type="text"
                value={customInput}
                onChange={(e) => handleCustomChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitCustom();
                  }
                }}
                placeholder="Type your own..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
              />
            </div>
            {onContinueCustom && (
              <div className="pl-7">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!customInput.trim()}
                  onClick={submitCustom}
                  className="h-auto min-h-0 px-3 py-1 text-xs font-medium text-(--brand-secondary-hex) hover:bg-white/10 hover:text-(--brand-secondary-hex) disabled:opacity-40"
                >
                  Continue
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowOther(true)}
            className="flex h-auto min-h-0 w-full items-center justify-start gap-2 px-0 py-1 text-left text-sm font-normal text-white/30 shadow-none hover:bg-transparent hover:text-white/50 focus-visible:ring-white/40 dark:hover:bg-transparent"
          >
            <span className="w-5 h-5 flex items-center justify-center rounded text-xs font-medium border border-white/10 shrink-0">
              {OPTION_LETTERS[otherLetterIdx]}
            </span>
            <span>Other...</span>
          </Button>
        )}
      </div>
    </div>
  );
}
