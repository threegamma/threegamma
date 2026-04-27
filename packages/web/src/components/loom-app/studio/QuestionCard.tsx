import type { Question } from "@fifth-door/schemas";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuestionsCardProps {
  questions: Question[];
  completedAnswers?: string[];
  onSubmit?: (answers: string[]) => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuestionsCard({ questions, completedAnswers, onSubmit }: QuestionsCardProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [showOther, setShowOther] = useState(false);
  const [customInput, setCustomInput] = useState("");

  if (completedAnswers) {
    return (
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-muted/30 text-muted-foreground">
          <HelpCircle className="w-4 h-4" />
          <span className="text-sm font-medium">Answers</span>
        </div>
        <div className="p-3 space-y-3">
          {questions.map((q, i) => (
            <div key={i} className="text-sm space-y-0.5">
              <div className="text-muted-foreground">{q.question}</div>
              <div className="text-foreground font-medium">{completedAnswers[i]}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const question = questions[currentIndex];
  const currentAnswer = answers[currentIndex];
  const isLast = currentIndex === questions.length - 1;

  const recommendedOption = question.options.find((o) => o.recommended);
  const recommendedIndex = question.options.findIndex((o) => o.recommended);
  const selectedOptionIndex = question.options.findIndex((o) => o.text === currentAnswer);
  const isCustomAnswer = currentAnswer && selectedOptionIndex === -1;
  const hasAnySelection = currentAnswer !== "";
  const hasOtherContent = showOther && customInput.trim() !== "";
  const canProceed = hasAnySelection || hasOtherContent || (!!recommendedOption && !showOther);
  const hasRecommendedForAll = questions.every((q) => q.options.some((o) => o.recommended));

  const handleSelectOption = (text: string) => {
    const newAnswers = [...answers];
    newAnswers[currentIndex] = text;
    setAnswers(newAnswers);
    setShowOther(false);
    setCustomInput("");
  };

  const handleSubmitCustom = () => {
    if (customInput.trim()) {
      handleSelectOption(customInput.trim());
    }
  };

  const flushCustomInput = (): string[] => {
    if (showOther && customInput.trim() && !currentAnswer) {
      const newAnswers = [...answers];
      newAnswers[currentIndex] = customInput.trim();
      setAnswers(newAnswers);
      setShowOther(false);
      setCustomInput("");
      return newAnswers;
    }
    return answers;
  };

  const resetOtherState = () => {
    setShowOther(false);
    setCustomInput("");
  };

  const handlePrev = () => {
    flushCustomInput();
    resetOtherState();
    setCurrentIndex((i) => Math.max(0, i - 1));
  };

  const handleNext = () => {
    flushCustomInput();
    resetOtherState();
    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
  };

  const handleContinue = () => {
    const currentAnswers = flushCustomInput();
    if (!currentAnswers[currentIndex] && recommendedOption) {
      const newAnswers = [...currentAnswers];
      newAnswers[currentIndex] = recommendedOption.text;
      setAnswers(newAnswers);
    }
    resetOtherState();
    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
  };

  const handleSubmit = () => {
    const currentAnswers = flushCustomInput();
    const finalAnswers = currentAnswers.map((a, i) => {
      if (a.trim()) return a;
      const rec = questions[i].options.find((o) => o.recommended);
      return rec?.text ?? "";
    });
    if (finalAnswers.every((a) => a.trim() !== "")) {
      onSubmit?.(finalAnswers);
    }
  };

  const handleJustGo = () => {
    const recommendedAnswers = questions.map((q) => {
      const rec = q.options.find((o) => o.recommended);
      return rec?.text ?? "";
    });
    onSubmit?.(recommendedAnswers);
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2 text-muted-foreground">
          <HelpCircle className="w-4 h-4" />
          <span className="text-sm font-medium">Questions</span>
        </div>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className={cn("size-6", currentIndex > 0 ? "" : "opacity-30")}
          >
            <ChevronUp className="w-4 h-4" />
          </Button>
          <span>
            {currentIndex + 1} of {questions.length}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleNext}
            disabled={currentIndex === questions.length - 1}
            className={cn("size-6", currentIndex < questions.length - 1 ? "" : "opacity-30")}
          >
            <ChevronDown className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Question */}
      <div className="p-3 space-y-2">
        <div className="flex gap-2 text-sm">
          <span className="font-semibold text-foreground">{currentIndex + 1}.</span>
          <span className="text-foreground">{question.question}</span>
        </div>

        {/* Options */}
        <div className="space-y-1 pl-4">
          {question.options.map((option, idx) => {
            const isSelected = selectedOptionIndex === idx;
            const showRecommended = idx === recommendedIndex && !hasAnySelection && !showOther;
            return (
              <Button
                key={option.text}
                type="button"
                variant="ghost"
                onClick={() => handleSelectOption(option.text)}
                className={cn(
                  "h-auto w-full justify-start gap-2 py-1 text-left text-sm font-normal hover:bg-transparent group",
                  isSelected || showRecommended
                    ? "text-foreground hover:text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "w-5 h-5 flex items-center justify-center rounded text-xs font-medium border shrink-0",
                    isSelected
                      ? "bg-primary border-primary text-primary-foreground"
                      : showRecommended
                        ? "bg-amber-600 border-amber-600 text-white"
                        : "border-border group-hover:border-foreground/30",
                  )}
                >
                  {OPTION_LETTERS[idx]}
                </span>
                <span className={isSelected || showRecommended ? "font-medium" : ""}>
                  {option.text}
                  {showRecommended && (
                    <span className="ml-1.5 text-xs text-amber-600">(recommended)</span>
                  )}
                </span>
              </Button>
            );
          })}

          {/* Other option */}
          {showOther || isCustomAnswer ? (
            <div className="flex items-center gap-2 py-1">
              <span
                className={cn(
                  "w-5 h-5 flex items-center justify-center rounded text-xs font-medium border shrink-0",
                  isCustomAnswer
                    ? "bg-primary border-primary text-primary-foreground"
                    : "border-border",
                )}
              >
                {OPTION_LETTERS[question.options.length]}
              </span>
              <input
                type="text"
                value={isCustomAnswer ? currentAnswer : customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  if (isCustomAnswer) {
                    handleSelectOption(e.target.value);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSubmitCustom();
                  } else if (e.key === "Escape") {
                    setShowOther(false);
                    setCustomInput("");
                  }
                }}
                placeholder="Type your answer..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowOther(true);
                const newAnswers = [...answers];
                newAnswers[currentIndex] = "";
                setAnswers(newAnswers);
              }}
              className="h-auto w-full justify-start gap-2 py-1 text-left text-sm font-normal text-muted-foreground/50 hover:bg-transparent hover:text-muted-foreground"
            >
              <span className="w-5 h-5 flex items-center justify-center rounded text-xs font-medium border border-border/50 shrink-0">
                {OPTION_LETTERS[question.options.length]}
              </span>
              <span>Other...</span>
            </Button>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-3 py-2 border-t border-border bg-muted/30">
        {hasRecommendedForAll && !isLast && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleJustGo}
            className="text-muted-foreground"
          >
            Just go
          </Button>
        )}
        {canProceed && (
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={isLast ? handleSubmit : handleContinue}
            className="border-0 bg-amber-700/80 text-white hover:bg-amber-700"
          >
            {isLast ? "Submit" : "Continue"}
          </Button>
        )}
      </div>
    </div>
  );
}
