import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export interface StarterTemplate {
  id: string;
  label: string;
  icon: LucideIcon;
  iconColor: string;
  prompts: string[];
}

const EXAMPLE_IDEAS = [
  "A party trivia game where wrong answers score points if they're funny enough",
  "Daily word puzzle where you decode a secret phrase one letter at a time",
  "Bluffing game where everyone claims to be an expert on a random topic",
  "Cooperative puzzle where players take turns placing tiles to build a path",
  "Social deduction game set in a haunted mansion with hidden roles",
  "Speed quiz where the answer to each question is a clue for the next one",
  "Card game where you draft abilities each round and compete in mini-challenges",
  "Drawing game where players guess what others drew using only emojis",
];

function useRotatingPlaceholder(items: string[], intervalMs: number, paused: boolean): string {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [items.length, intervalMs, paused]);

  return items[index] ?? "";
}

interface IdeaTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  starters: StarterTemplate[];
}

export function IdeaTextarea({ value, onChange, onSubmit, starters }: IdeaTextareaProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasContent = value.length > 0;
  const placeholder = useRotatingPlaceholder(EXAMPLE_IDEAS, 3500, isFocused || hasContent);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        onSubmit();
      }
    },
    [onSubmit],
  );

  const handleStarterClick = (starter: StarterTemplate) => {
    const others = starter.prompts.filter((p) => p !== value);
    onChange(others[Math.floor(Math.random() * others.length)]);
    textareaRef.current?.focus();
  };

  return (
    <div className="rounded-xl border-2 border-white/20 bg-white/10 backdrop-blur-sm focus-within:border-white/50 focus-within:ring-1 focus-within:ring-white/20 transition-colors">
      <div className="relative">
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder=""
          className="min-h-28 max-h-64 overflow-y-auto pr-14 text-base md:text-lg resize-none border-0 bg-transparent text-white placeholder:text-white/40 focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {!hasContent && (
          <div className="pointer-events-none absolute inset-0 flex items-start px-3 py-2">
            <AnimatePresence mode="wait">
              <motion.span
                key={placeholder}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 0.45, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className="text-base md:text-lg text-white select-none"
              >
                {placeholder}...
              </motion.span>
            </AnimatePresence>
          </div>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onSubmit}
          disabled={!hasContent}
          className="absolute bottom-3 right-3 rounded-lg bg-white/20 text-white shadow-none hover:bg-white/30 hover:text-white active:scale-[0.93] disabled:opacity-30 focus-visible:border-white/40 focus-visible:ring-white/40"
        >
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5 px-3 pb-3">
        {starters.map((starter) => (
          <Button
            key={starter.id}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleStarterClick(starter)}
            className="h-auto min-h-0 gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-normal text-white/60 shadow-none hover:border-white/30 hover:bg-white/10 hover:text-white/90 active:scale-[0.97] focus-visible:border-white/40 focus-visible:ring-white/40 [&_svg]:size-3.5"
          >
            <starter.icon style={{ color: starter.iconColor }} />
            {starter.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
