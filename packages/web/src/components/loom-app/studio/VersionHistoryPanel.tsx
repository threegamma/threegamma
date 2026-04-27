import type { GameVersion } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { orpc } from "@/lib/api";

interface VersionHistoryPanelProps {
  gameId: number;
  previewVersionId?: number | null;
  onPreviewVersion: (versionId: number) => void;
  onExitPreview: () => void;
  onVersionRestored?: () => void;
}

export function VersionHistoryPanel({
  gameId,
  previewVersionId,
  onPreviewVersion,
  onExitPreview,
  onVersionRestored,
}: VersionHistoryPanelProps) {
  const queryClient = useQueryClient();
  const [restoreTarget, setRestoreTarget] = React.useState<GameVersion | null>(null);

  const { data: versions } = useQuery(
    orpc.games.getVersions.queryOptions({
      input: { gameId },
    }),
  );

  const [isRestoring, setIsRestoring] = React.useState(false);

  const rollbackMutation = useMutation(orpc.games.rollbackToVersion.mutationOptions());

  const handleRestore = async () => {
    if (!restoreTarget) return;
    const label = restoreTarget.summary ?? `Version ${restoreTarget.version}`;
    setIsRestoring(true);
    try {
      await rollbackMutation.mutateAsync({
        gameId,
        versionNumber: restoreTarget.version,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: orpc.games.getBySlug.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.games.getVersions.key() }),
        queryClient.invalidateQueries({ queryKey: orpc.games.getGameVersion.key() }),
      ]);
      setRestoreTarget(null);
      onExitPreview();
      onVersionRestored?.();
      toast.success(`Restored version: ${label}`);
    } catch (error) {
      toast.error("Failed to restore version", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
      setIsRestoring(false);
    }
  };

  const groups = versions ? computeVersionGroups(versions) : [];

  return (
    <div className="w-full md:w-[300px] shrink-0 h-full md:border-r border-border bg-card">
      <ScrollArea className="h-full">
        {groups.length === 0 ? (
          <p className="px-3 py-3 text-xs text-muted-foreground">No previous versions yet</p>
        ) : (
          <div className="py-1">
            {groups.map((group) =>
              group.type === "version" ? (
                <VersionEntry
                  key={group.version.id}
                  version={group.version}
                  isPreviewing={
                    previewVersionId === group.version.id ||
                    (group.version.isActive && previewVersionId == null)
                  }
                  isPreviewingOther={
                    previewVersionId != null && previewVersionId !== group.version.id
                  }
                  onPreview={() => onPreviewVersion(group.version.id)}
                  onExitPreview={onExitPreview}
                  onRestore={() => setRestoreTarget(group.version)}
                />
              ) : (
                <RevertedGroup
                  key={`reverted-${group.versions[0]!.id}`}
                  versions={group.versions}
                  previewVersionId={previewVersionId}
                  onPreview={onPreviewVersion}
                  onRestore={setRestoreTarget}
                />
              ),
            )}
          </div>
        )}
      </ScrollArea>
      <AlertDialog
        open={!!restoreTarget}
        onOpenChange={(open) => !open && !isRestoring && setRestoreTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore this version?</AlertDialogTitle>
            <AlertDialogDescription>
              This will restore your project to how it looked on{" "}
              {restoreTarget &&
                new Date(restoreTarget.createdAt).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              . Recent changes stay in the chat and can be reapplied anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRestoring}>Cancel</AlertDialogCancel>
            <Button onClick={handleRestore} disabled={isRestoring}>
              {isRestoring ? <Loader2 className="w-4 h-4 animate-spin" /> : "Restore"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface VersionEntryProps {
  version: GameVersion;
  isPreviewing?: boolean;
  isPreviewingOther?: boolean;
  onPreview?: () => void;
  onExitPreview?: () => void;
  onRestore: () => void;
}

function VersionEntry({
  version,
  isPreviewing = false,
  isPreviewingOther = false,
  onPreview,
  onExitPreview,
  onRestore,
}: VersionEntryProps) {
  const label = version.summary ?? `Version ${version.version}`;
  const isActive = version.isActive;
  const timestamp = new Date(version.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const handleRowClick = () => {
    if (isActive) {
      if (isPreviewingOther) {
        onExitPreview?.();
      }
      return;
    }
    onPreview?.();
  };

  const rowSurface = isPreviewing
    ? "bg-blue-500/15"
    : isActive
      ? isPreviewingOther
        ? "bg-muted/30 hover:bg-muted/45"
        : "bg-muted/30"
      : "hover:bg-accent/30";

  const rowCursor = !isActive || (isActive && isPreviewingOther) ? "cursor-pointer" : "";

  return (
    <div
      className={`relative min-w-0 py-2 pr-3 ${isActive ? "border-l-2 border-l-primary pl-[10px]" : "pl-3"} ${rowSurface} ${rowCursor}`}
      onClick={handleRowClick}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-hidden">
          <p
            className={`text-xs truncate ${isActive ? "font-medium text-foreground" : "text-foreground/80"}`}
            title={label}
          >
            {label}
          </p>
        </div>
        <div className="shrink-0 h-6 flex items-center justify-end gap-1 basis-auto">
          {isActive ? (
            <span className="text-[10px] font-medium text-primary whitespace-nowrap">Current</span>
          ) : isPreviewing ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestore();
              }}
              className="text-[10px] text-blue-500 hover:text-blue-400 whitespace-nowrap"
            >
              Restore
            </button>
          ) : (
            <span className="text-[10px] text-muted-foreground whitespace-nowrap">{timestamp}</span>
          )}
        </div>
      </div>
    </div>
  );
}

interface RevertedGroupProps {
  versions: GameVersion[];
  previewVersionId?: number | null;
  onPreview: (versionId: number) => void;
  onRestore: (v: GameVersion) => void;
}

function RevertedGroup({ versions, previewVersionId, onPreview, onRestore }: RevertedGroupProps) {
  const [expanded, setExpanded] = React.useState(false);
  const isPreviewingInGroup = versions.some((v) => v.id === previewVersionId);

  return (
    <div className="mx-2 my-1 rounded-md border border-border/50 bg-muted/30 overflow-hidden">
      <div className="w-full flex items-center justify-between px-3 py-2 text-[11px] text-muted-foreground">
        <span>
          {versions.length} {versions.length === 1 ? "edit" : "edits"} reverted
        </span>
        {expanded ? (
          isPreviewingInGroup ? null : (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-[10px] text-muted-foreground hover:text-foreground"
            >
              Hide
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-[10px] text-muted-foreground hover:text-foreground"
          >
            Show
          </button>
        )}
      </div>
      {expanded &&
        versions.map((v) => (
          <VersionEntry
            key={v.id}
            version={v}
            isPreviewing={previewVersionId === v.id}
            onPreview={() => onPreview(v.id)}
            onRestore={() => onRestore(v)}
          />
        ))}
    </div>
  );
}

type VersionGroup =
  | { type: "version"; version: GameVersion }
  | { type: "reverted"; versions: GameVersion[] };

function computeVersionGroups(versions: GameVersion[]): VersionGroup[] {
  const sorted = [...versions].sort((a, b) => b.version - a.version);
  const groups: VersionGroup[] = [];

  const activeVersion = sorted.find((v) => v.isActive);
  if (!activeVersion) {
    return sorted.map((v) => ({ type: "version", version: v }));
  }

  const ancestorIds = new Set(activeVersion.ancestorGameVersionIds ?? []);
  ancestorIds.add(activeVersion.id);

  let i = 0;
  while (i < sorted.length) {
    const current = sorted[i]!;
    const isInLineage = ancestorIds.has(current.id);

    if (isInLineage) {
      groups.push({ type: "version", version: current });
      i++;
    } else {
      const reverted: GameVersion[] = [];
      while (i < sorted.length && !ancestorIds.has(sorted[i]!.id)) {
        reverted.push(sorted[i]!);
        i++;
      }
      if (reverted.length > 0) {
        groups.push({ type: "reverted", versions: reverted });
      }
    }
  }

  return groups;
}
