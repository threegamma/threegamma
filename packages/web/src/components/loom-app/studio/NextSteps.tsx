import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Database, Globe, ImageIcon, Share2, Upload } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { orpc } from "@/lib/api";
import { copyChallengeLinkToClipboard } from "@/lib/challenge";
import { DescribeDialog } from "../CoverArtEditor";
import type { LoomSessionId, ViewMode } from "./types";

// =============================================================================
// Step definitions
// =============================================================================

interface StepDefinition {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  viewMode?: ViewMode;
  manualDismiss?: boolean;
}

const STEP_DEFINITIONS: StepDefinition[] = [
  {
    id: "manage-content",
    label: "Manage Content",
    description: "Review and customize your game's content",
    icon: <Database className="w-3.5 h-3.5" />,
    viewMode: "data",
    manualDismiss: true,
  },
  {
    id: "cover-art",
    label: "Add Cover Art",
    description: "Add cover art to make your game stand out",
    icon: <ImageIcon className="w-3.5 h-3.5" />,
  },
  {
    id: "publish-game",
    label: "Publish Game",
    description: "Share your game with the community",
    icon: <Globe className="w-3.5 h-3.5" />,
    viewMode: "publish",
  },
  {
    id: "publish-newest-version",
    label: "Publish Newest Version",
    description: "Your game has unpublished changes",
    icon: <Upload className="w-3.5 h-3.5" />,
    viewMode: "publish",
  },
  {
    id: "share-game",
    label: "Share Game",
    description: "Send a challenge link to friends",
    icon: <Share2 className="w-3.5 h-3.5" />,
    manualDismiss: true,
  },
];

// =============================================================================
// Dismissed state (localStorage)
// =============================================================================

function getDismissedSteps(gameId: number): Set<string> {
  try {
    const stored = localStorage.getItem(`next-steps-dismissed-${gameId}`);
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
}

function persistDismissedSteps(gameId: number, dismissed: Set<string>) {
  try {
    localStorage.setItem(`next-steps-dismissed-${gameId}`, JSON.stringify([...dismissed]));
  } catch {
    // Ignore localStorage errors
  }
}

// =============================================================================
// Hook
// =============================================================================

interface VisibleStep extends StepDefinition {
  onAction: () => void;
  onDismiss?: () => void;
}

interface UseNextStepsOptions {
  sessionId: LoomSessionId;
  gameId: number;
  gameSlug: string;
  onViewModeChange: (mode: ViewMode) => void;
  actionOverrides: Record<string, () => void>;
}

function useNextSteps({
  sessionId,
  gameId,
  gameSlug,
  onViewModeChange,
  actionOverrides,
}: UseNextStepsOptions): VisibleStep[] {
  const { data: game } = useQuery(orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }));

  const { data: contentData } = useQuery({
    ...orpc.loom.listContent.queryOptions({ input: { sessionId } }),
    staleTime: 60_000,
  });

  const [dismissed, setDismissed] = React.useState<Set<string>>(() => getDismissedSteps(gameId));

  React.useEffect(() => {
    setDismissed(getDismissedSteps(gameId));
  }, [gameId]);

  const dismissStep = React.useCallback(
    (stepId: string) => {
      setDismissed((prev) => {
        const next = new Set(prev);
        next.add(stepId);
        persistDismissedSteps(gameId, next);
        return next;
      });
    },
    [gameId],
  );

  return React.useMemo(() => {
    if (!game) return [];

    const hasContent = (contentData?.contentTypes?.length ?? 0) > 0;
    const hasCoverArt = !!game.coverImageUrl;
    const isPublished = game.status === "published";
    const hasNewerVersion =
      isPublished &&
      game.activeVersionNumber != null &&
      game.publishedVersionNumber != null &&
      game.activeVersionNumber > game.publishedVersionNumber;

    const visibilityMap: Record<string, boolean> = {
      "manage-content": hasContent && !dismissed.has("manage-content"),
      "cover-art": !hasCoverArt,
      "publish-game": !isPublished,
      "publish-newest-version": hasNewerVersion,
      "share-game": isPublished && !dismissed.has("share-game"),
    };

    return STEP_DEFINITIONS.filter((step) => visibilityMap[step.id]).map((step) => ({
      ...step,
      onAction:
        actionOverrides[step.id] ??
        (step.viewMode ? () => onViewModeChange(step.viewMode!) : () => {}),
      onDismiss: step.manualDismiss ? () => dismissStep(step.id) : undefined,
    }));
  }, [game, contentData, dismissed, onViewModeChange, dismissStep, actionOverrides]);
}

// =============================================================================
// Components
// =============================================================================

interface NextStepItemProps {
  step: VisibleStep;
}

function NextStepItem({ step }: NextStepItemProps) {
  return (
    <div className="flex items-center group">
      {step.onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            step.onDismiss?.();
          }}
          className="h-5 w-5 shrink-0 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-accent p-0 -mr-1"
          title="Dismiss"
        >
          <Check className="w-3 h-3" />
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        onClick={step.onAction}
        className="h-auto py-1 px-2 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5"
        title={step.description}
      >
        {step.icon}
        {step.label}
        <ChevronRight className="w-3 h-3 opacity-0 -ml-1 group-hover:opacity-100 transition-opacity" />
      </Button>
    </div>
  );
}

interface NextStepsProps {
  sessionId: LoomSessionId;
  gameId: number;
  gameSlug: string;
  onViewModeChange: (mode: ViewMode) => void;
  onCoverArtAddToChat?: (message: string) => void;
}

export function NextSteps({
  sessionId,
  gameId,
  gameSlug,
  onViewModeChange,
  onCoverArtAddToChat,
}: NextStepsProps) {
  const [showDescribeDialog, setShowDescribeDialog] = React.useState(false);
  const [coverArtDescription, setCoverArtDescription] = React.useState("");

  const { data: game } = useQuery(orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }));

  const actionOverrides = React.useMemo(
    () => ({
      "cover-art": () => setShowDescribeDialog(true),
      "share-game": () => copyChallengeLinkToClipboard(gameId, game?.playStyle === "daily"),
    }),
    [gameId, game?.playStyle],
  );

  const handleCoverArtSubmit = React.useCallback(() => {
    const description = coverArtDescription.trim();
    const message = description
      ? `Generate cover art for this game with the following description:\n\n${description}`
      : "Generate cover art for this game.";
    onCoverArtAddToChat?.(message);
    setCoverArtDescription("");
    setShowDescribeDialog(false);
  }, [coverArtDescription, onCoverArtAddToChat]);

  const steps = useNextSteps({
    sessionId,
    gameId,
    gameSlug,
    onViewModeChange,
    actionOverrides,
  });

  if (steps.length === 0 && !showDescribeDialog) return null;

  return (
    <>
      {steps.length > 0 && (
        <div className="flex items-center gap-1 px-4 py-1.5 border-t border-border bg-card/50">
          <span className="text-xs text-muted-foreground/60 font-medium mr-1">Next steps</span>
          <div className="flex items-center gap-0.5 flex-wrap">
            {steps.map((step) => (
              <NextStepItem key={step.id} step={step} />
            ))}
          </div>
        </div>
      )}
      <DescribeDialog
        open={showDescribeDialog}
        onOpenChange={setShowDescribeDialog}
        customDescription={coverArtDescription}
        onDescriptionChange={setCoverArtDescription}
        onSubmit={handleCoverArtSubmit}
      />
    </>
  );
}
