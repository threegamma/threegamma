import type { Game, RemixSuggestion } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Clock, Loader2, RefreshCw, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { TilePlaceholder } from "@/components/GameTile";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { captureEvent } from "@/lib/posthog";
import { cn } from "@/lib/utils";
import { useStudioInitStore } from "@/stores/studioInitStore";

interface RemixSuggestionStepProps {
  game: Game;
  onBack: () => void;
}

type RemixStep = "theme" | "mechanical" | "extras";

export function RemixSuggestionStep({ game, onBack }: RemixSuggestionStepProps) {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const setStudioInit = useStudioInitStore((s) => s.set);
  const [currentStep, setCurrentStep] = useState<RemixStep>("theme");
  const [selectedTheme, setSelectedTheme] = useState<RemixSuggestion | null>(null);
  const [customTheme, setCustomTheme] = useState("");
  const [selectedMechanical, setSelectedMechanical] = useState<RemixSuggestion | null>(null);
  const [customMechanical, setCustomMechanical] = useState("");
  const [customIdeas, setCustomIdeas] = useState("");
  const [previousThemeSuggestions, setPreviousThemeSuggestions] = useState<RemixSuggestion[]>([]);

  const themeDisplayValue = customTheme.trim() || selectedTheme?.title || null;
  const hasThemeSelected = !!customTheme.trim() || !!selectedTheme;
  const themeForPrompt =
    customTheme.trim() ||
    (selectedTheme ? `${selectedTheme.title} (${selectedTheme.description})` : undefined);
  const mechanicalDisplayValue = customMechanical.trim() || selectedMechanical?.title || null;
  const hasMechanicalValue = !!customMechanical.trim() || !!selectedMechanical;

  const {
    data: themes,
    isLoading: loadingThemes,
    isFetching: fetchingThemes,
  } = useQuery(
    orpc.games.generateThemeSuggestions.queryOptions({
      input: {
        gameId: game.id,
        previousSuggestions:
          previousThemeSuggestions.length > 0 ? previousThemeSuggestions : undefined,
      },
    }),
  );

  const handleRefreshThemes = () => {
    if (themes) {
      setPreviousThemeSuggestions((prev) => [...prev, ...themes]);
    }
  };

  const [committedTheme, setCommittedTheme] = useState<string | undefined>(undefined);

  const { data: mechanicalSuggestions, isLoading: loadingMechanical } = useQuery({
    ...orpc.games.generateMechanicalSuggestions.queryOptions({
      input: { gameId: game.id, selectedTheme: committedTheme },
    }),
    enabled: !!committedTheme,
  });

  const handleSelectTheme = (title: string, description: string) => {
    setSelectedTheme({ title, description });
    setCustomTheme("");
    setCommittedTheme(`${title} (${description})`);
    setTimeout(() => setCurrentStep("mechanical"), 200);
  };

  const handleCustomThemeSubmit = () => {
    if (customTheme.trim()) {
      setCommittedTheme(customTheme.trim());
      setCurrentStep("mechanical");
    }
  };

  const handleSelectMechanical = (title: string, description: string) => {
    setSelectedMechanical({ title, description });
    setCustomMechanical("");
    setTimeout(() => setCurrentStep("extras"), 200);
  };

  const handleSkipMechanical = () => {
    setCurrentStep("extras");
  };

  const handleStart = () => {
    const extraIdeas = customIdeas.trim() || undefined;

    const mechanicalPart =
      customMechanical.trim() ||
      (selectedMechanical ? `${selectedMechanical.title}: ${selectedMechanical.description}` : "");
    const ruleChanges = [mechanicalPart, extraIdeas].filter(Boolean).join(". ") || undefined;

    let prompt = themeForPrompt
      ? `Remix "${game.title}" with a "${themeForPrompt}" theme. Update the visuals, copy, and assets to match this new aesthetic.`
      : `Remix "${game.title}" with a fresh new theme of your choice. Update the visuals, copy, and assets to match the new aesthetic.`;

    if (ruleChanges) {
      prompt += `\n\nAlso make these gameplay changes: ${ruleChanges}`;
    }

    const hasSignedInUser = !!session?.user;
    const initContext = {
      type: "remix" as const,
      gameId: game.id,
      prompt,
      theme: themeDisplayValue ?? undefined,
      ruleChanges,
    };

    captureEvent("create_remix_clicked", {
      game_id: game.id,
      theme: themeDisplayValue,
      has_mechanical_tweak: !!selectedMechanical || !!customMechanical.trim(),
      has_custom_ideas: !!extraIdeas,
      requires_sign_in: !hasSignedInUser,
    });

    if (!hasSignedInUser) {
      useStudioInitStore.getState().persist(initContext);
      void navigate({
        to: "/sign-in",
        search: { redirect: "/sessions/new/chat" },
      });
      return;
    }

    setStudioInit(initContext);
    void navigate({
      to: "/sessions/$id/$tab",
      params: { id: "new", tab: "chat" },
    });
  };

  const playerLabel =
    game.minPlayers === game.maxPlayers
      ? `${game.minPlayers} player`
      : `${game.minPlayers}-${game.maxPlayers} players`;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl md:text-4xl font-heading text-white tracking-tight">
        Remix {game.title}
      </h2>

      <GamePreview game={game} playerLabel={playerLabel} />

      <div className="space-y-3">
        {currentStep !== "theme" && hasThemeSelected && (
          <CompletedAnswer
            number={1}
            question="Theme"
            answer={themeDisplayValue!}
            onEdit={() => setCurrentStep("theme")}
          />
        )}

        {currentStep === "theme" && (
          <ActiveQuestion
            number={1}
            question="Pick a theme"
            isLoading={loadingThemes}
            loadingText="Generating theme ideas..."
          >
            <SuggestionList
              suggestions={themes}
              selectedTitle={selectedTheme?.title ?? null}
              customValue={customTheme}
              onSelect={handleSelectTheme}
              onCustomChange={(v) => {
                setCustomTheme(v);
                setSelectedTheme(null);
              }}
              onCustomSubmit={handleCustomThemeSubmit}
              customPlaceholder="e.g. Underwater, 1920s Jazz Club..."
              onRefresh={handleRefreshThemes}
              isFetching={fetchingThemes}
            />
          </ActiveQuestion>
        )}

        {currentStep !== "theme" && currentStep !== "mechanical" && hasMechanicalValue && (
          <CompletedAnswer
            number={2}
            question="Twist"
            answer={mechanicalDisplayValue!}
            onEdit={() => setCurrentStep("mechanical")}
          />
        )}

        {currentStep === "mechanical" && (
          <ActiveQuestion
            number={2}
            question="Add a twist"
            optional
            isLoading={loadingMechanical}
            loadingText="Generating twist ideas..."
          >
            <SuggestionList
              suggestions={mechanicalSuggestions}
              selectedTitle={selectedMechanical?.title ?? null}
              customValue={customMechanical}
              onSelect={handleSelectMechanical}
              onCustomChange={(v) => {
                setCustomMechanical(v);
                setSelectedMechanical(null);
              }}
              onCustomSubmit={() => {
                if (customMechanical.trim()) setCurrentStep("extras");
              }}
              customPlaceholder="e.g. No undo allowed, add time limit..."
              onSkip={handleSkipMechanical}
            />
          </ActiveQuestion>
        )}

        {currentStep === "extras" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className="rounded-lg border border-white/15 bg-white/5 p-3 space-y-2"
          >
            <div className="flex gap-2 text-sm">
              <span className="font-semibold text-white">3.</span>
              <span className="text-white">Anything else?</span>
              <span className="text-white/30">(optional)</span>
            </div>
            <div className="pl-5">
              <Textarea
                value={customIdeas}
                onChange={(e) => setCustomIdeas(e.target.value)}
                placeholder="Any other changes you'd like..."
                className="min-h-16 resize-none rounded-lg border-white/15 bg-white/5 text-sm text-white placeholder:text-white/30 focus-visible:border-white/40"
                autoFocus
              />
            </div>
          </motion.div>
        )}
      </div>

      <div className="flex items-center justify-between pt-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="gap-2 text-white/60 hover:text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        {currentStep === "extras" && (
          <Button
            type="button"
            variant="ghost"
            onClick={handleStart}
            className="inline-flex h-auto min-h-0 items-center gap-2 rounded-full bg-(--brand-secondary-hex) px-6 py-3 text-sm font-semibold text-brand-primary shadow-md transition-all hover:bg-(--brand-secondary-hex) hover:shadow-lg hover:brightness-110 hover:text-brand-primary active:scale-[0.97] disabled:opacity-40 focus-visible:ring-white/40"
          >
            <Sparkles className="w-4 h-4" />
            Remix this game
          </Button>
        )}
      </div>
    </div>
  );
}

interface CompletedAnswerProps {
  number: number;
  question: string;
  answer: string;
  onEdit: () => void;
}

function CompletedAnswer({ number, question, answer, onEdit }: CompletedAnswerProps) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/5 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex gap-2 text-sm">
          <span className="font-semibold text-white/50">{number}.</span>
          <span className="text-white/50">{question}</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onEdit}
          className="h-auto min-h-0 shrink-0 px-2 py-0 text-xs font-normal text-white/30 shadow-none transition-colors hover:bg-white/5 hover:text-white/60 focus-visible:ring-white/40"
        >
          Edit
        </Button>
      </div>
      <div className="pl-5 mt-1">
        <span className="text-sm font-medium text-(--brand-secondary-hex)">{answer}</span>
      </div>
    </div>
  );
}

interface ActiveQuestionProps {
  number: number;
  question: string;
  optional?: boolean;
  isLoading: boolean;
  loadingText: string;
  children: React.ReactNode;
}

function ActiveQuestion({
  number,
  question,
  optional,
  isLoading,
  loadingText,
  children,
}: ActiveQuestionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className="rounded-lg border border-white/15 bg-white/5 overflow-hidden"
    >
      <div className="p-3">
        <div className="flex gap-2 text-sm mb-3">
          <span className="font-semibold text-white">{number}.</span>
          <span className="text-white">{question}</span>
          {optional && <span className="text-white/30">(optional)</span>}
        </div>
        {isLoading ? (
          <div className="flex items-center gap-2 py-2 pl-5">
            <Loader2 className="w-4 h-4 text-white/30 animate-spin" />
            <p className="text-xs text-white/30">{loadingText}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </motion.div>
  );
}

interface SuggestionListProps {
  suggestions: RemixSuggestion[] | undefined;
  selectedTitle: string | null;
  customValue: string;
  onSelect: (title: string, description: string) => void;
  onCustomChange: (value: string) => void;
  onCustomSubmit: () => void;
  customPlaceholder: string;
  onRefresh?: () => void;
  isFetching?: boolean;
  onSkip?: () => void;
}

function SuggestionList({
  suggestions,
  selectedTitle,
  customValue,
  onSelect,
  onCustomChange,
  onCustomSubmit,
  customPlaceholder,
  onRefresh,
  isFetching,
  onSkip,
}: SuggestionListProps) {
  return (
    <div className="space-y-2 pl-5">
      <div className="flex justify-end -mt-1 mb-1">
        {onRefresh && suggestions && suggestions.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isFetching}
            className="h-auto min-h-0 gap-1 px-0 py-0 text-xs font-normal text-white/40 shadow-none hover:bg-transparent hover:text-white/70 disabled:opacity-30 [&_svg]:size-3"
          >
            <RefreshCw className={cn(isFetching && "animate-spin")} />
            More ideas
          </Button>
        )}
      </div>

      {suggestions?.map((suggestion) => {
        const isSelected = selectedTitle === suggestion.title && !customValue.trim();
        return (
          <SuggestionOption
            key={suggestion.title}
            title={suggestion.title}
            description={suggestion.description}
            isSelected={isSelected}
            onClick={() => onSelect(suggestion.title, suggestion.description)}
          />
        );
      })}

      <div
        className={cn(
          "rounded-lg border p-3 transition-all",
          customValue.trim()
            ? "border-(--brand-secondary-hex)/50 bg-(--brand-secondary-hex)/10"
            : "border-white/10 bg-white/5",
        )}
      >
        <div className="flex items-center gap-2">
          <RadioIcon checked={!!customValue.trim()} />
          <input
            type="text"
            value={customValue}
            onChange={(e) => onCustomChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && customValue.trim()) {
                onCustomSubmit();
              }
            }}
            placeholder={customPlaceholder}
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
          />
        </div>
      </div>

      {onSkip && (
        <Button
          type="button"
          variant="ghost"
          onClick={onSkip}
          className="h-auto min-h-0 w-full justify-center py-2 text-xs font-normal text-white/40 shadow-none hover:bg-transparent hover:text-white/60"
        >
          Skip this step
        </Button>
      )}
    </div>
  );
}

interface SuggestionOptionProps {
  title: string;
  description: string;
  isSelected: boolean;
  onClick: () => void;
}

function SuggestionOption({ title, description, isSelected, onClick }: SuggestionOptionProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      className={cn(
        "h-auto min-h-0 w-full flex items-start justify-start gap-2 rounded-lg border p-3 text-left font-normal whitespace-normal shadow-none transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none focus-visible:ring-white/40",
        isSelected
          ? "border-(--brand-secondary-hex)/50 bg-(--brand-secondary-hex)/10 hover:bg-(--brand-secondary-hex)/10"
          : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10",
      )}
    >
      <RadioIcon checked={isSelected} />
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{title}</p>
        <p className="text-xs text-white/50 mt-0.5 leading-relaxed">{description}</p>
      </div>
    </Button>
  );
}

interface GamePreviewProps {
  game: Game;
  playerLabel: string;
}

function GamePreview({ game, playerLabel }: GamePreviewProps) {
  return (
    <div className="flex gap-4 items-start">
      <div className="shrink-0 w-16 aspect-square relative rounded-lg overflow-hidden bg-muted">
        {game.coverImageUrl ? (
          <img
            src={game.coverImageUrl}
            alt={game.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <TilePlaceholder title={game.title} />
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-white/60 line-clamp-2">{game.subtitle}</p>
        <div className="flex items-center gap-3 mt-1 text-xs text-white/50">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {playerLabel}
          </span>
          {game.estimatedDurationMinutes && (
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {game.estimatedDurationMinutes} min
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function RadioIcon({ checked }: { checked: boolean }) {
  return (
    <div
      className={cn(
        "mt-0.5 shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors",
        checked ? "border-(--brand-secondary-hex)" : "border-white/30",
      )}
    >
      {checked && <div className="w-2 h-2 rounded-full bg-(--brand-secondary-hex)" />}
    </div>
  );
}
