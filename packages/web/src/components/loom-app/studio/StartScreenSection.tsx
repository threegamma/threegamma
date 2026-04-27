import { useQuery, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { orpc, orpcClient } from "@/lib/api";
import { SectionLabel } from "../primitives";

type StartScreenAnimation =
  | "none"
  | "wiggle"
  | "bounce"
  | "pulse"
  | "float"
  | "shake"
  | "glow"
  | "pop";
const ANIMATION_OPTIONS: { value: StartScreenAnimation; label: string }[] = [
  { value: "none", label: "None" },
  { value: "wiggle", label: "Wiggle" },
  { value: "bounce", label: "Bounce" },
  { value: "pulse", label: "Pulse" },
  { value: "float", label: "Float" },
  { value: "shake", label: "Shake" },
  { value: "glow", label: "Glow" },
  { value: "pop", label: "Pop" },
];

interface StartScreenSectionProps {
  gameId: number;
  gameSlug: string;
  onStartScreenConfigSaved?: () => void;
}

export function StartScreenSection({
  gameId,
  gameSlug,
  onStartScreenConfigSaved,
}: StartScreenSectionProps) {
  const { isLoading: loadingGame } = useQuery(
    orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }),
  );

  if (loadingGame) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StartScreenTextSection
        gameId={gameId}
        gameSlug={gameSlug}
        onStartScreenConfigSaved={onStartScreenConfigSaved}
      />

      <AnimationsSection
        gameId={gameId}
        gameSlug={gameSlug}
        onStartScreenConfigSaved={onStartScreenConfigSaved}
      />
    </div>
  );
}

interface StartScreenTextSectionProps {
  gameId: number;
  gameSlug: string;
  onStartScreenConfigSaved?: () => void;
}

function StartScreenTextSection({
  gameId,
  gameSlug,
  onStartScreenConfigSaved,
}: StartScreenTextSectionProps) {
  const queryClient = useQueryClient();
  const [quickRules, setQuickRules] = React.useState<[string, string, string]>(["", "", ""]);
  const [winCondition, setWinCondition] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [initialized, setInitialized] = React.useState(false);
  const previousGameSlugRef = React.useRef(gameSlug);

  const { data: gameDetails } = useQuery({
    ...orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }),
    enabled: !!gameSlug,
  });

  React.useEffect(() => {
    if (gameDetails && !initialized) {
      const gameplay = gameDetails.gameDescription?.gameplay ?? [];
      setQuickRules([gameplay[0] ?? "", gameplay[1] ?? "", gameplay[2] ?? ""]);
      setWinCondition(gameDetails.gameDescription?.end ?? "");
      setInitialized(true);
    }
  }, [gameDetails, initialized]);

  React.useEffect(() => {
    if (previousGameSlugRef.current === gameSlug) return;
    previousGameSlugRef.current = gameSlug;
    setInitialized(false);
  }, [gameSlug]);

  const serverQuickRules = (gameDetails?.gameDescription?.gameplay ?? []).slice(0, 3);
  const serverWinCondition = gameDetails?.gameDescription?.end ?? "";
  const parsedQuickRules = quickRules
    .map((rule) => rule.trim())
    .filter(Boolean)
    .slice(0, 3);
  const isDirty =
    initialized &&
    (winCondition !== serverWinCondition ||
      JSON.stringify(parsedQuickRules) !== JSON.stringify(serverQuickRules));

  const handleQuickRuleChange = (index: 0 | 1 | 2, value: string) => {
    setQuickRules((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      next[index] = value;
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const existingConfig = gameDetails?.startScreenConfig;
      await orpcClient.games.updateStartScreenInstructionsAndConfig({
        gameId,
        quickRules: parsedQuickRules,
        winCondition: winCondition.trim(),
        config: {
          titleAnimation: existingConfig?.titleAnimation,
          buttonAnimation: existingConfig?.buttonAnimation,
        },
      });
      queryClient.invalidateQueries({
        queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: orpc.loom.getGame.queryOptions({ input: { gameId } }).queryKey,
      });
      onStartScreenConfigSaved?.();
      toast.success("Start screen instructions saved!");
    } catch (error) {
      toast.error("Failed to save start screen instructions", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionLabel>Instructions</SectionLabel>
        <Button onClick={handleSave} disabled={!isDirty || isSaving} size="sm">
          {isSaving ? "Saving..." : "Save"}
        </Button>
      </div>
      <div className="rounded-lg border border-border bg-card p-4 space-y-4">
        <p className="text-xs text-muted-foreground">
          Configure the short instructions shown on the splash screen.
        </p>
        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Quick Rules</p>
          <div className="space-y-3">
            {[0, 1, 2].map((idx) => {
              const ruleIndex = idx as 0 | 1 | 2;
              return (
                <Textarea
                  key={ruleIndex}
                  value={quickRules[ruleIndex]}
                  onChange={(event) => handleQuickRuleChange(ruleIndex, event.target.value)}
                  placeholder={`Enter instruction ${ruleIndex + 1}...`}
                  className="min-h-[64px]"
                />
              );
            })}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Win Condition</p>
          <Textarea
            value={winCondition}
            onChange={(event) => setWinCondition(event.target.value)}
            placeholder="First player to 10 points wins."
            className="min-h-[72px]"
          />
        </div>
      </div>
    </div>
  );
}

interface AnimationsSectionProps {
  gameId: number;
  gameSlug: string;
  onStartScreenConfigSaved?: () => void;
}

function AnimationsSection({ gameId, gameSlug, onStartScreenConfigSaved }: AnimationsSectionProps) {
  const queryClient = useQueryClient();
  const [titleAnimation, setTitleAnimation] = React.useState<StartScreenAnimation>("wiggle");
  const [buttonAnimation, setButtonAnimation] = React.useState<StartScreenAnimation>("bounce");
  const [isSaving, setIsSaving] = React.useState(false);
  const [initialized, setInitialized] = React.useState(false);
  const previousGameSlugRef = React.useRef(gameSlug);

  const { data: gameDetails } = useQuery({
    ...orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }),
    enabled: !!gameSlug,
  });

  React.useEffect(() => {
    if (gameDetails && !initialized) {
      const config = gameDetails.startScreenConfig;
      setTitleAnimation((config?.titleAnimation as StartScreenAnimation) ?? "wiggle");
      setButtonAnimation((config?.buttonAnimation as StartScreenAnimation) ?? "bounce");
      setInitialized(true);
    }
  }, [gameDetails, initialized]);

  React.useEffect(() => {
    if (previousGameSlugRef.current === gameSlug) return;
    previousGameSlugRef.current = gameSlug;
    setInitialized(false);
  }, [gameSlug]);

  const serverTitleAnimation =
    (gameDetails?.startScreenConfig?.titleAnimation as StartScreenAnimation) ?? "wiggle";
  const serverButtonAnimation =
    (gameDetails?.startScreenConfig?.buttonAnimation as StartScreenAnimation) ?? "bounce";
  const isDirty =
    initialized &&
    (titleAnimation !== serverTitleAnimation || buttonAnimation !== serverButtonAnimation);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await orpcClient.games.updateStartScreenConfig({
        gameId,
        config: {
          titleAnimation,
          buttonAnimation,
        },
      });
      queryClient.invalidateQueries({
        queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: orpc.loom.getGame.queryOptions({ input: { gameId } }).queryKey,
      });
      onStartScreenConfigSaved?.();
      toast.success("Start screen animations saved!");
    } catch (error) {
      toast.error("Failed to save animations", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionLabel>Animations</SectionLabel>
        <Button onClick={handleSave} disabled={!isDirty || isSaving} size="sm">
          {isSaving ? "Saving..." : "Save"}
        </Button>
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground">Title</span>
            <select
              value={titleAnimation}
              onChange={(event) => setTitleAnimation(event.target.value as StartScreenAnimation)}
              className="h-8 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            >
              {ANIMATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground">Play Button</span>
            <select
              value={buttonAnimation}
              onChange={(event) => setButtonAnimation(event.target.value as StartScreenAnimation)}
              className="h-8 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
            >
              {ANIMATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
