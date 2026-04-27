import type { Game, GameBySlug } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Globe, Link2, Loader2, Save, Send, Shield, Tag, Users } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { TilePlaceholder } from "@/components/GameTile";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/lib/api";
import { isAdmin, useSession } from "@/lib/auth";
import { getFrontendUrl } from "@/lib/env";
import { CoverArtEditor } from "../CoverArtEditor";
import { EmptyState } from "../primitives";

// ---------------------------------------------------------------------------
// PublishView (middle panel)
// ---------------------------------------------------------------------------

interface PublishViewProps {
  gameId: number | null;
  gameSlug: string | null;
  onAddToChat?: (message: string) => void;
  children: React.ReactNode;
}

export function PublishView({ gameId, gameSlug, onAddToChat, children }: PublishViewProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {gameId && gameSlug ? (
          <PublishContent gameId={gameId} gameSlug={gameSlug} onAddToChat={onAddToChat} />
        ) : (
          <EmptyState
            icon={<Globe className="w-12 h-12" />}
            title="No game yet"
            description="Once a game is created in this session, you can publish it to the community here."
          />
        )}
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PublishContent - editable form
// ---------------------------------------------------------------------------

interface PublishContentProps {
  gameId: number;
  gameSlug: string;
  onAddToChat?: (message: string) => void;
}

function PublishContent({ gameId, gameSlug, onAddToChat }: PublishContentProps) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const userIsAdmin = isAdmin(session?.user);

  const { data: gameData, isLoading } = useQuery(
    orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }),
  );

  // Local form state - initialized from fetched data
  const [title, setTitle] = React.useState("");
  const [subtitle, setSubtitle] = React.useState("");
  const [estimatedDuration, setEstimatedDuration] = React.useState("");

  // Sync form state when server data loads or when viewing a different game
  React.useEffect(() => {
    if (gameData) {
      setTitle(gameData.title);
      setSubtitle(gameData.subtitle || gameData.gameDescription?.goal || "");
      setEstimatedDuration(
        gameData.estimatedDurationMinutes != null ? String(gameData.estimatedDurationMinutes) : "",
      );
    }
  }, [gameData]);

  const isDirty =
    gameData != null &&
    (title !== gameData.title ||
      subtitle !== (gameData.subtitle ?? "") ||
      estimatedDuration !==
        (gameData.estimatedDurationMinutes != null
          ? String(gameData.estimatedDurationMinutes)
          : ""));

  // Save mutation
  const saveMutation = useMutation(
    orpc.games.updateGameDetails.mutationOptions({
      onSuccess: () => {
        toast.success("Game details saved");
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
        });
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to save");
      },
    }),
  );

  // Publish mutation
  const publishMutation = useMutation(
    orpc.games.publish.mutationOptions({
      onSuccess: () => {
        toast.success("Game published");
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
        });
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to publish");
      },
    }),
  );

  // Unpublish mutation
  const unpublishMutation = useMutation(
    orpc.games.unpublish.mutationOptions({
      onSuccess: () => {
        toast.success("Game unpublished");
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
        });
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to unpublish");
      },
    }),
  );

  const handleSave = () => {
    const parsedDuration = estimatedDuration.trim() ? Number.parseInt(estimatedDuration, 10) : null;

    saveMutation.mutate({
      gameId,
      title: title.trim(),
      subtitle: subtitle.trim(),
      estimatedDurationMinutes:
        parsedDuration != null && !Number.isNaN(parsedDuration) ? parsedDuration : null,
    });
  };

  const handleStatusToggle = async () => {
    if (!gameData) return;
    if (gameData.status === "published") {
      unpublishMutation.mutate({ gameId });
    } else {
      // If subtitle isn't saved yet but we have a local value, save it first
      if (!gameData.subtitle?.trim() && subtitle.trim()) {
        const parsedDuration = estimatedDuration.trim()
          ? Number.parseInt(estimatedDuration, 10)
          : null;
        await saveMutation.mutateAsync({
          gameId,
          title: title.trim(),
          subtitle: subtitle.trim(),
          estimatedDurationMinutes:
            parsedDuration != null && !Number.isNaN(parsedDuration) ? parsedDuration : null,
        });
      }
      publishMutation.mutate({ gameId: gameSlug });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <p className="text-muted-foreground">Loading game details...</p>
      </div>
    );
  }

  if (!gameData) {
    return (
      <EmptyState
        icon={<Globe className="w-12 h-12" />}
        title="Game not found"
        description="Could not load game details."
      />
    );
  }

  const isPublished = gameData.status === "published";
  const isToggling = publishMutation.isPending || unpublishMutation.isPending;
  const isDraftAhead =
    isPublished &&
    gameData.publishedVersionNumber != null &&
    gameData.activeVersionNumber != null &&
    gameData.activeVersionNumber > gameData.publishedVersionNumber;

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div>
        <h2 className="text-lg font-heading text-foreground">Publish to Community</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Edit your game details and preview how it will appear on Fifth Door.
        </p>
      </div>

      <div className="space-y-4">
        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="publish-title">Title</Label>
          <Input
            id="publish-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Game title"
          />
        </div>

        {/* Subtitle */}
        <div className="space-y-1.5">
          <Label htmlFor="publish-subtitle">Game Description</Label>
          <Textarea
            id="publish-subtitle"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="A short tagline for your game"
            rows={3}
          />
        </div>

        {/* Estimated Duration */}
        <div className="space-y-1.5">
          <Label htmlFor="publish-duration">Estimated Duration (minutes)</Label>
          <Input
            id="publish-duration"
            type="number"
            min={1}
            value={estimatedDuration}
            onChange={(e) => setEstimatedDuration(e.target.value)}
            placeholder="e.g. 10"
            className="w-32"
          />
        </div>

        {/* Players (read-only) */}
        <div className="space-y-1.5">
          <Label>Players</Label>
          <p className="text-sm text-muted-foreground">
            {gameData.minPlayers === gameData.maxPlayers
              ? `${gameData.minPlayers}`
              : `${gameData.minPlayers}-${gameData.maxPlayers}`}
          </p>
        </div>

        {/* Save button */}
        <Button
          onClick={handleSave}
          disabled={!isDirty || !title.trim() || saveMutation.isPending}
          className="w-full"
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {saveMutation.isPending ? "Saving..." : "Save and Apply"}
        </Button>
      </div>

      {/* Cover Art */}
      <CoverArtRequirement gameId={gameId} gameData={gameData} onAddToChat={onAddToChat} />

      {/* Draft-ahead banner */}
      {isDraftAhead && (
        <div className="border border-amber-500/40 bg-amber-500/10 rounded-md p-3 text-xs text-amber-700 dark:text-amber-400 space-y-2">
          <p>
            <span className="font-medium">
              Your draft (v{gameData.activeVersionNumber}) is ahead of your published version (v
              {gameData.publishedVersionNumber}).
            </span>{" "}
            Test your changes in the preview, then publish when ready.
          </p>
          <Button
            size="sm"
            onClick={() => publishMutation.mutate({ gameId: gameSlug })}
            disabled={publishMutation.isPending}
            className="w-full"
          >
            {publishMutation.isPending
              ? "Publishing..."
              : `Publish v${gameData.activeVersionNumber}`}
          </Button>
        </div>
      )}

      {/* Publish toggle */}
      <div className="border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Publish Game</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Status: {isPublished ? "Published" : "Draft"}
              {isPublished
                ? " — Your game is visible in Community Games and can be featured."
                : " — Toggle to publish your game to the community."}
            </p>
          </div>
          <Switch
            checked={isPublished}
            onCheckedChange={handleStatusToggle}
            disabled={isToggling || (!isPublished && (!gameData.coverImageUrl || !subtitle.trim()))}
          />
        </div>
        {!isPublished && (!gameData.coverImageUrl || !subtitle.trim()) && (
          <p className="text-xs text-amber-500 mt-1.5">
            {!gameData.coverImageUrl && !subtitle.trim()
              ? "Cover art and game description are required before publishing."
              : !gameData.coverImageUrl
                ? "Cover art is required before publishing."
                : "Game description is required before publishing."}
          </p>
        )}
      </div>

      {/* Share button - visible when published */}
      {isPublished && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => {
            const url = `${getFrontendUrl()}/discover/play/${gameId}`;
            navigator.clipboard.writeText(url);
            toast.success("Link copied");
          }}
        >
          <Link2 className="w-4 h-4" />
          Share Game Link
        </Button>
      )}

      {isPublished && (
        <RedditPublishingStatus gameId={gameId} gameSlug={gameSlug} gameData={gameData} />
      )}

      {userIsAdmin && <AdminSection gameId={gameId} gameSlug={gameSlug} gameData={gameData} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// RedditPublishingStatus
// ---------------------------------------------------------------------------

interface RedditPublishingStatusProps {
  gameId: number;
  gameSlug: string;
  gameData: GameBySlug;
}

function RedditPublishingStatus({ gameId, gameSlug, gameData }: RedditPublishingStatusProps) {
  const queryClient = useQueryClient();

  const sendMutation = useMutation(
    orpc.games.sendForRedditPublishing.mutationOptions({
      onSuccess: () => {
        toast.success("Sent for Reddit publishing");
        queryClient.invalidateQueries({
          queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
        });
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to send for Reddit publishing");
      },
    }),
  );

  const redditVersionId = gameData.redditPublishedGameVersionId;
  const publishedVersionId = gameData.publishedGameVersionId;
  const isUpToDate = redditVersionId != null && redditVersionId === publishedVersionId;
  const isStale = redditVersionId != null && redditVersionId !== publishedVersionId;
  const isPending = gameData.sentForRedditPublishing;

  if (isUpToDate) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Check className="w-4 h-4 text-green-500" />
        Live on Reddit (v{gameData.redditPublishedVersionNumber})
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
          {isStale
            ? `Reddit is on v${gameData.redditPublishedVersionNumber ?? "?"}, published is v${gameData.publishedVersionNumber ?? "?"} — update pending`
            : "Pending Reddit publishing"}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {isStale && (
        <p className="text-xs text-amber-500">
          Reddit is on v{gameData.redditPublishedVersionNumber ?? "?"}, published is v
          {gameData.publishedVersionNumber ?? "?"}
        </p>
      )}
      <Button
        variant="outline"
        className="w-full"
        onClick={() => sendMutation.mutate({ gameId })}
        disabled={sendMutation.isPending}
      >
        {sendMutation.isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        {sendMutation.isPending
          ? "Sending..."
          : isStale
            ? "Re-send for Reddit Publishing"
            : "Send for Reddit Publishing"}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// CoverArtRequirement - cover art section for publish form
// ---------------------------------------------------------------------------

interface CoverArtRequirementProps {
  gameId: number;
  gameData: GameBySlug;
  onAddToChat?: (message: string) => void;
}

function CoverArtRequirement({ gameId, gameData, onAddToChat }: CoverArtRequirementProps) {
  return (
    <div className="border-t border-border pt-4 space-y-3">
      <div>
        <p className="text-sm font-medium text-foreground">Cover Art</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {gameData.coverImageUrl ? "Your game's cover art." : "Required for publishing."}
        </p>
      </div>
      <CoverArtEditor
        gameId={gameId}
        coverImageUrl={gameData.coverImageUrl}
        onAddToChat={onAddToChat}
        variant="compact"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// AdminSection - admin-only controls
// ---------------------------------------------------------------------------

const KNOWN_TAGS = [
  { value: "puzzle", label: "Puzzle" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "infinite", label: "Infinite" },
  { value: "solo", label: "Solo" },
  { value: "multiplayer", label: "Multiplayer" },
] as const;

interface AdminSectionProps {
  gameId: number;
  gameSlug: string;
  gameData: GameBySlug | undefined;
}

function AdminSection({ gameId, gameSlug, gameData }: AdminSectionProps) {
  const queryClient = useQueryClient();

  const { data: tags = [] } = useQuery(orpc.admin.listGameTags.queryOptions({ input: { gameId } }));

  const invalidateGame = () => {
    queryClient.invalidateQueries({
      queryKey: orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }).queryKey,
    });
    queryClient.invalidateQueries({
      queryKey: orpc.admin.listGameTags.queryOptions({ input: { gameId } }).queryKey,
    });
  };

  const confirmRedditMutation = useMutation(
    orpc.admin.confirmRedditPublished.mutationOptions({
      onSuccess: (data) => {
        toast.success(`Confirmed Reddit publish (v${data.versionNumber})`);
        invalidateGame();
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to confirm Reddit publish");
      },
    }),
  );

  const featureMutation = useMutation(
    orpc.admin.setGameFeatured.mutationOptions({
      onSuccess: () => {
        toast.success(gameData?.remixable ? "Removed from Featured" : "Added to Featured");
        invalidateGame();
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : "Failed to update featured status");
      },
    }),
  );

  const addTagMutation = useMutation(
    orpc.admin.addGameTag.mutationOptions({
      onSuccess: () => invalidateGame(),
    }),
  );

  const removeTagMutation = useMutation(
    orpc.admin.removeGameTag.mutationOptions({
      onSuccess: () => invalidateGame(),
    }),
  );

  const isFeatured = gameData?.remixable ?? false;
  const isTagPending = addTagMutation.isPending || removeTagMutation.isPending;

  const handleFeatureToggle = () => {
    featureMutation.mutate({ gameId, featured: !isFeatured });
  };

  const toggleTag = (tag: string) => {
    if (tags.includes(tag)) {
      removeTagMutation.mutate({ gameId, tag });
    } else {
      addTagMutation.mutate({ gameId, tag });
    }
  };

  return (
    <div className="border-t border-border pt-4">
      <div className="flex items-center gap-2 mb-3">
        <Shield className="w-4 h-4 text-amber-400" />
        <p className="text-sm font-medium text-amber-400">Admin</p>
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Feature Game</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isFeatured
                ? "Featured — appears in the Featured section."
                : "Not Featured — toggle to feature on Discover."}
            </p>
          </div>
          <Switch
            checked={isFeatured}
            onCheckedChange={handleFeatureToggle}
            disabled={featureMutation.isPending}
          />
        </div>

        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Tag className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">Tags</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {KNOWN_TAGS.map(({ value, label }) => {
              const active = tags.includes(value);
              return (
                <Button
                  key={value}
                  type="button"
                  variant={active ? "default" : "ghost"}
                  size="sm"
                  onClick={() => toggleTag(value)}
                  disabled={isTagPending}
                  className={`h-auto rounded-full px-2.5 py-1 text-xs ${
                    active
                      ? ""
                      : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-muted-foreground"
                  }`}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>

        {gameData?.status === "published" && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Published to Reddit</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {gameData.redditPublishedGameVersionId
                  ? `Currently v${gameData.redditPublishedVersionNumber}`
                  : "Not yet published to Reddit"}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => confirmRedditMutation.mutate({ gameId })}
              disabled={confirmRedditMutation.isPending}
            >
              {confirmRedditMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              {confirmRedditMutation.isPending ? "Confirming..." : "Mark as Published"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PublishPreviewPanel (right-hand side)
// ---------------------------------------------------------------------------

interface PublishPreviewPanelProps {
  gameSlug: string | null;
}

export function PublishPreviewPanel({ gameSlug }: PublishPreviewPanelProps) {
  const { data: gameData } = useQuery({
    ...orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug ?? "" } }),
    enabled: !!gameSlug,
  });

  const { data: session } = useSession();

  const previewGame = React.useMemo(
    (): Game | null => buildPreviewGame(gameData ?? null, session),
    [gameData, session],
  );

  return (
    <div className="h-full flex flex-col bg-card">
      <div className="shrink-0 px-4 py-3 border-b border-border">
        <h3 className="text-sm font-medium text-foreground">Tile Preview</h3>
        <p className="text-xs text-muted-foreground mt-0.5">How your game appears on Fifth Door</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        {previewGame ? (
          <GameTilePreviewCard game={previewGame} />
        ) : (
          <div className="text-center text-muted-foreground">
            <Globe className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No game to preview</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildPreviewGame(
  gameData: GameBySlug | null,
  session: { user?: { id?: string; name?: string | null; image?: string | null } | null } | null,
): Game | null {
  if (!gameData) return null;
  return {
    id: gameData.id,
    slug: gameData.slug,
    title: gameData.title,
    subtitle: gameData.subtitle ?? "",
    coverImageUrl: gameData.coverImageUrl,
    remixable: false,
    remixedFromGameId: null,
    remixedFromGameTitle: null,
    minPlayers: gameData.minPlayers,
    maxPlayers: gameData.maxPlayers,
    estimatedDurationMinutes: gameData.estimatedDurationMinutes ?? null,
    ownerUserId: session?.user?.id ?? "",
    ownerUsername: session?.user?.name ?? null,
    ownerAvatarUrl: session?.user?.image ?? null,
    status: gameData.status,
    createdAt: new Date(),
    updatedAt: new Date(),
    publishedGameVersionId: gameData.publishedGameVersionId ?? null,
    rulebook: "",
    leaderboardMode: gameData.leaderboardMode,
    playStyle: gameData.playStyle ?? "freeplay",
  };
}

// ---------------------------------------------------------------------------
// Game Tile Preview Card - static version of the DiscoverMode GameTile
// ---------------------------------------------------------------------------

interface GameTilePreviewCardProps {
  game: Game;
}

function GameTilePreviewCard({ game }: GameTilePreviewCardProps) {
  const playerLabel =
    game.minPlayers === game.maxPlayers
      ? `${game.minPlayers}p`
      : `${game.minPlayers}-${game.maxPlayers}p`;

  return (
    <div className="w-54 md:w-66 aspect-[3/4] flex flex-col rounded-xl overflow-hidden bg-muted shadow-md">
      <div className="relative flex-1 min-h-0 overflow-hidden">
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

      <div className="shrink-0" style={{ backgroundColor: game.chromeColor ?? "#074030" }}>
        <div className="p-3 liquid-glass">
          <h3 className="text-sm font-semibold text-white leading-tight line-clamp-2">
            {game.title}
          </h3>
          {game.subtitle && (
            <p className="text-[11px] text-white/70 leading-snug line-clamp-2 mt-0.5">
              {game.subtitle}
            </p>
          )}
          <div className="flex items-center gap-2 mt-1 text-[11px] text-white/70">
            <span className="flex items-center gap-0.5">
              <Users className="w-3 h-3" />
              {playerLabel}
            </span>
            {game.estimatedDurationMinutes && (
              <span className="flex items-center gap-0.5">
                <Clock className="w-3 h-3" />
                {game.estimatedDurationMinutes}m
              </span>
            )}
          </div>
          {game.ownerUsername && (
            <div className="flex items-center gap-1 mt-1.5 text-[11px] text-white/60">
              <Avatar className="w-3.5 h-3.5">
                {game.ownerAvatarUrl && <AvatarImage src={game.ownerAvatarUrl} />}
                <AvatarFallback className="text-[7px]">
                  {game.ownerUsername.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{game.ownerUsername}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
