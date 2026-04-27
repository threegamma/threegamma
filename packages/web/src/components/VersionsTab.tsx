import type { GameBySlug } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RedditSetupDialog } from "@/components/RedditSetupDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { orpc } from "@/lib/api";
import { isAdmin, useSession } from "@/lib/auth";

interface VersionsTabProps {
  gameId: string;
  gameData: GameBySlug | null | undefined;
}

interface VersionRowProps {
  version: {
    id: number;
    version: number;
    engine: "forge" | "canvas" | "loom";
    sdkVersion: string | null;
    createdAt: Date;
    rolledBackFrom: number | null;
  };
  isPublished: boolean;
  isLatest: boolean;
  gameId: number;
}

function VersionRow({ version, isPublished, isLatest, gameId }: VersionRowProps) {
  const queryClient = useQueryClient();

  const publishMutation = useMutation(
    orpc.games.publish.mutationOptions({
      onSuccess: (result) => {
        toast.success(result.message);
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.key(),
        });
        queryClient.invalidateQueries({
          queryKey: orpc.games.getVersions.key(),
        });
      },
      onError: (error) => {
        toast.error("Failed to publish version", {
          description: error.message,
        });
      },
    }),
  );

  const publishSpecificMutation = useMutation(
    orpc.games.publish.mutationOptions({
      onSuccess: (result) => {
        toast.success(result.message);
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.key(),
        });
        queryClient.invalidateQueries({
          queryKey: orpc.games.getVersions.key(),
        });
      },
      onError: (error) => {
        toast.error("Failed to publish version", {
          description: error.message,
        });
      },
    }),
  );

  const rollbackMutation = useMutation(
    orpc.games.rollbackToVersion.mutationOptions({
      onSuccess: (result) => {
        toast.success(result.message);
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.key(),
        });
        queryClient.invalidateQueries({
          queryKey: orpc.games.getVersions.key(),
        });
        queryClient.invalidateQueries({
          queryKey: orpc.games.getGameVersion.key(),
        });
      },
      onError: (error) => {
        toast.error("Failed to rollback version", {
          description: error.message,
        });
      },
    }),
  );

  const handlePublish = () => {
    publishMutation.mutate({ gameId: gameId.toString() });
  };

  const handlePublishVersion = () => {
    publishSpecificMutation.mutate({ gameId: gameId.toString(), versionNumber: version.version });
  };

  const handleRollback = () => {
    rollbackMutation.mutate({ gameId, versionNumber: version.version });
  };

  const formattedDate = new Date(version.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <TableRow className="h-12">
      <TableCell className="font-medium">Version {version.version}</TableCell>
      <TableCell>
        <div className="flex gap-2 flex-wrap">
          {isPublished && (
            <Badge variant="default" className="gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Published
            </Badge>
          )}
          {isLatest && !isPublished && <Badge variant="secondary">Latest</Badge>}
          {version.sdkVersion && (
            <Badge variant="outline" className="font-mono text-xs">
              SDK {version.sdkVersion}
            </Badge>
          )}
          {version.rolledBackFrom && (
            <Badge variant="outline" className="gap-1">
              <Undo2 className="w-3 h-3" />
              Rolled back from v{version.rolledBackFrom}
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell>{formattedDate}</TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-2">
          {!isLatest && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRollback}
              disabled={rollbackMutation.isPending}
            >
              <Undo2 className="w-4 h-4 mr-2" />
              {rollbackMutation.isPending ? "Rolling back..." : "Rollback"}
            </Button>
          )}
          {!isPublished && (
            <Button
              size="sm"
              onClick={isLatest ? handlePublish : handlePublishVersion}
              disabled={publishMutation.isPending || publishSpecificMutation.isPending}
            >
              {publishMutation.isPending || publishSpecificMutation.isPending
                ? "Publishing..."
                : "Publish"}
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function RedditStatusSection({ gameId }: { gameId: number }) {
  const [showSetupDialog, setShowSetupDialog] = useState(false);
  const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);
  const queryClient = useQueryClient();

  const statusQuery = useQuery(
    orpc.subredditMapping.checkStatus.queryOptions({
      input: { gameId },
    }),
  );

  const disconnectMutation = useMutation(
    orpc.subredditMapping.disconnect.mutationOptions({
      onSuccess: () => {
        toast.success("Reddit connection removed");
        queryClient.invalidateQueries({
          queryKey: orpc.subredditMapping.checkStatus.key({ input: { gameId } }),
        });
        setShowDisconnectDialog(false);
      },
      onError: (error) => {
        toast.error("Failed to disconnect", {
          description: error.message,
        });
      },
    }),
  );

  if (statusQuery.isLoading) {
    return (
      <div className="p-4 border rounded-lg bg-muted/50">
        <div className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Checking Reddit connection...</span>
        </div>
      </div>
    );
  }

  const status = statusQuery.data;

  return (
    <>
      <div className="p-4 border rounded-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg
              className="w-6 h-6"
              viewBox="0 0 24 24"
              fill="currentColor"
              role="img"
              aria-label="Reddit"
            >
              <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
            </svg>
            <div>
              <p className="font-medium">Reddit</p>
              {status?.connected ? (
                <div className="flex items-center gap-2 text-sm">
                  {status.status === "verified" ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <span className="text-muted-foreground">
                        Connected to r/{status.subredditName}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4 text-yellow-500" />
                      <span className="text-muted-foreground">
                        Pending setup for r/{status.subredditName}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Not connected</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {status?.connected ? (
              <>
                {status.status === "pending" && (
                  <Button variant="outline" size="sm" onClick={() => setShowSetupDialog(true)}>
                    Continue Setup
                  </Button>
                )}
                {status.status === "verified" && (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={`https://reddit.com/r/${status.subredditName}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View on Reddit
                      <ExternalLink className="w-3 h-3 ml-1" />
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setShowDisconnectDialog(true)}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => setShowSetupDialog(true)}>
                Connect to Reddit
              </Button>
            )}
          </div>
        </div>
      </div>

      <RedditSetupDialog gameId={gameId} open={showSetupDialog} onOpenChange={setShowSetupDialog} />

      <AlertDialog open={showDisconnectDialog} onOpenChange={setShowDisconnectDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect from Reddit?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the connection between your game and r/{status?.subredditName}. The
              game will no longer be playable on that subreddit until you reconnect.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => disconnectMutation.mutate({ gameId })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function VersionsTab({ gameId: _gameId, gameData }: VersionsTabProps) {
  const { data: session } = useSession();
  const { data: versions, isLoading } = useQuery(
    orpc.games.getVersions.queryOptions({
      input: { gameId: gameData?.id || 0 },
      enabled: !!gameData?.id,
    }),
  );

  const showRedditPublishing = isAdmin(session?.user);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (!versions || versions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No versions found for this game.</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto space-y-6">
      {showRedditPublishing && (
        <div>
          <h3 className="font-semibold text-lg mb-2">Publishing</h3>
          <RedditStatusSection gameId={gameData?.id || 0} />
        </div>
      )}

      <div>
        <div className="mb-4">
          <h3 className="font-semibold text-lg">Version History</h3>
          <p className="text-sm text-muted-foreground">
            View all versions of this game. Publishing a version makes it live on Fifth Door and any
            connected platforms.
          </p>
        </div>

        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Version</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {versions.map((version, index) => (
                <VersionRow
                  key={version.id}
                  version={version}
                  isPublished={gameData?.publishedGameVersionId === version.id}
                  isLatest={index === 0}
                  gameId={gameData?.id || 0}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
