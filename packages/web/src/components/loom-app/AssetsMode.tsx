import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { startCase } from "lodash-es";
import {
  Gamepad2,
  Image as ImageIcon,
  Layers,
  Monitor,
  Music,
  Palette,
  Sparkles,
  Upload,
} from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { GenerateAssetsModal } from "@/components/GenerateAssetsModal";
import { StyleReferenceIndicator } from "@/components/StyleReferenceIndicator";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageContainer } from "@/components/ui/page-container";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { orpc, orpcClient } from "@/lib/api";
import { useAppShell } from "./AppShellContext";
import { CoverArtEditor } from "./CoverArtEditor";
import { MobileAppShell } from "./MobileAppShell";
import { MobileNavSheet } from "./MobileNavSheet";
import { SectionLabel, SelectButton, TabButton } from "./primitives";
import { StartScreenSection } from "./studio/StartScreenSection";

export type AssetSubTab = "ingame" | "cover-art" | "start-screen";

interface LoomGame {
  id: number;
  slug: string;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  creatorName: string | null;
}

const LAST_GAME_KEY = "loom-assets-last-slug";

export function AssetsMode() {
  const isMobile = useIsMobile();
  const { isNavSheetOpen, setNavSheetOpen } = useAppShell();

  const [games, setGames] = React.useState<LoomGame[]>([]);
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Load generated games only (non-seeded, same as Gallery tab)
  React.useEffect(() => {
    const loadGames = async () => {
      try {
        // Only show generated games (not seeded/reference games)
        const gamesList = await orpcClient.loom.listGames({ limit: 50 });
        setGames(gamesList);

        // Try to restore last selected game from localStorage
        const lastSlug = localStorage.getItem(LAST_GAME_KEY);
        if (lastSlug) {
          const gameExists = gamesList.some((g) => g.slug === lastSlug);
          if (gameExists) {
            setSelectedSlug(lastSlug);
          } else {
            localStorage.removeItem(LAST_GAME_KEY);
            if (gamesList.length > 0) {
              setSelectedSlug(gamesList[0].slug);
            }
          }
        } else if (gamesList.length > 0 && !selectedSlug) {
          setSelectedSlug(gamesList[0].slug);
        }
      } catch {
        setGames([]);
      } finally {
        setLoading(false);
      }
    };
    loadGames();
  }, [selectedSlug]);

  // Save selected game to localStorage when it changes
  React.useEffect(() => {
    if (selectedSlug !== null) {
      localStorage.setItem(LAST_GAME_KEY, selectedSlug);
    }
  }, [selectedSlug]);

  const [activeSubTab, setActiveSubTab] = React.useState<AssetSubTab>("ingame");
  const selectedGame = games.find((g) => g.slug === selectedSlug);

  // Reusable game button for desktop
  const GameButton = ({ game }: { game: LoomGame }) => (
    <SelectButton
      key={game.slug}
      isActive={selectedSlug === game.slug}
      onClick={() => setSelectedSlug(game.slug)}
    >
      <div className="flex items-center gap-2">
        <Gamepad2 className="w-4 h-4 text-primary shrink-0" />
        <span className="truncate">{game.title}</span>
      </div>
      {game.creatorName && (
        <span className="text-xs text-muted-foreground ml-auto">{game.creatorName}</span>
      )}
    </SelectButton>
  );

  // Mobile layout
  if (isMobile) {
    const mobileNavControls = (closeSheet: () => void) => (
      <div className="space-y-4 max-h-[60vh] overflow-y-auto">
        <div className="space-y-2">
          <SectionLabel>Generated Games</SectionLabel>
          <div className="space-y-1">
            {games.map((game) => (
              <SelectButton
                key={game.slug}
                isActive={selectedSlug === game.slug}
                onClick={() => {
                  setSelectedSlug(game.slug);
                  closeSheet();
                }}
              >
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate">{game.title}</span>
                </div>
                {game.creatorName && (
                  <span className="text-xs text-muted-foreground ml-auto">{game.creatorName}</span>
                )}
              </SelectButton>
            ))}
            {games.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground px-2">
                No generated games yet. Create games in the Studio tab.
              </p>
            )}
          </div>
        </div>
      </div>
    );

    return (
      <>
        <MobileAppShell variant="page">
          <div className="h-full overflow-y-auto bg-background">
            <div className="sticky top-0 z-10 border-b border-border bg-background px-4 pb-4 pt-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-heading text-foreground">Assets</h2>
                  {selectedGame && (
                    <p className="mt-1 text-sm text-muted-foreground">{selectedGame.title}</p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNavSheetOpen(true)}
                >
                  Games
                </Button>
              </div>
            </div>

            <div className="p-4 pb-safe">
              {selectedGame ? (
                <AssetGrid gameId={selectedGame.id} gameSlug={selectedGame.slug} isMobile />
              ) : (
                <div className="flex flex-col items-center justify-center py-16">
                  <Gamepad2 className="mb-4 h-12 w-12 text-muted-foreground/50" />
                  <p className="text-muted-foreground">
                    {games.length === 0 ? "No generated games yet" : "Tap Games to select a game"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </MobileAppShell>

        <MobileNavSheet isOpen={isNavSheetOpen} onOpenChange={setNavSheetOpen} hideNavTabs>
          {mobileNavControls}
        </MobileNavSheet>
      </>
    );
  }

  // Desktop layout
  return (
    <PageContainer className="min-h-0 max-w-none px-0 py-0">
      <div className="h-full font-body flex">
        {/* Sidebar */}
        <div className="w-64 shrink-0 border-r border-border bg-card flex flex-col">
          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            <div className="space-y-2">
              <div className="px-1">
                <SectionLabel>Generated Games</SectionLabel>
              </div>
              <div className="space-y-1">
                {games.map((game) => (
                  <GameButton key={game.slug} game={game} />
                ))}
              </div>
            </div>

            {games.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground px-2">
                No generated games yet. Create games in the Studio tab.
              </p>
            )}
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0 overflow-auto p-4 md:p-6 lg:p-8">
          {selectedGame ? (
            <AssetGrid
              gameId={selectedGame.id}
              gameSlug={selectedGame.slug}
              activeSubTab={activeSubTab}
              onActiveSubTabChange={setActiveSubTab}
            />
          ) : (
            <div className="h-full flex items-center justify-center">
              <p className="text-muted-foreground">
                {games.length === 0 ? "No generated games yet" : "Select a game to manage assets"}
              </p>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}

// =============================================================================
// ASSET GRID
// =============================================================================

interface AssetGridProps {
  gameId: number;
  gameSlug: string;
  isMobile?: boolean;
  /** Callback to navigate to chat with prepopulated message */
  onAddToChat?: (message: string) => void;
  /** Controlled sub-tab state (optional - uses internal state if not provided) */
  activeSubTab?: AssetSubTab;
  /** Callback when sub-tab changes */
  onActiveSubTabChange?: (tab: AssetSubTab) => void;
  /** Callback when start screen config is saved */
  onStartScreenConfigSaved?: () => void;
}

export function AssetGrid({
  gameId,
  gameSlug,
  isMobile = false,
  onAddToChat,
  activeSubTab: controlledSubTab,
  onActiveSubTabChange,
  onStartScreenConfigSaved,
}: AssetGridProps) {
  const queryClient = useQueryClient();
  const [bulkModalOpen, setBulkModalOpen] = React.useState(false);
  const [generatingSlugs, setGeneratingSlugs] = React.useState<Set<string>>(new Set());
  const [internalSubTab, setInternalSubTab] = React.useState<AssetSubTab>("ingame");
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = onActiveSubTabChange ?? setInternalSubTab;

  // Get game version (this also gives us the gameId)
  const { data: gameVersionData, isLoading: loadingVersion } = useQuery(
    orpc.games.getGameVersion.queryOptions({ input: { gameId: gameSlug } }),
  );

  // Get assets for game
  const { data: assetsData, isLoading: loadingAssets } = useQuery({
    ...orpc.assets.getAssetsForGame.queryOptions({
      input: { gameVersionId: gameVersionData?.id || 0 },
    }),
    enabled: !!gameVersionData?.id,
  });

  const { data: gameData } = useQuery(
    orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug } }),
  );

  const generateAssetsMutation = useMutation(orpc.assets.generateAssets.mutationOptions());
  const generateUploadUrlMutation = useMutation(orpc.assets.generateUploadUrl.mutationOptions());
  const confirmUploadMutation = useMutation(orpc.assets.confirmUpload.mutationOptions());
  // Listen for asset generation SSE events
  React.useEffect(() => {
    if (!gameId || generatingSlugs.size === 0) return;

    const currentGameId = gameId;
    let iterator: AsyncGenerator<unknown, void, unknown> | null = null;

    async function startStream() {
      try {
        iterator = await orpcClient.gameGeneration.generationUpdates({ gameId: currentGameId });

        for await (const event of iterator) {
          const typedEvent = event as {
            type: string;
            data: Record<string, unknown> & { status?: string };
          };

          if (typedEvent.type === "asset_generation_update") {
            const status = typedEvent.data.status;

            if (status === "completed") {
              const slug =
                typeof typedEvent.data.slug === "string" ? typedEvent.data.slug : undefined;

              if (slug && generatingSlugs.has(slug)) {
                // Individual asset success - refresh assets
                if (gameVersionData?.id) {
                  queryClient.invalidateQueries({
                    queryKey: orpc.assets.getAssetsForGame.queryOptions({
                      input: { gameVersionId: gameVersionData.id },
                    }).queryKey,
                  });
                }
                toast.success(`Asset "${slug}" generated successfully!`);
                setGeneratingSlugs((prev) => {
                  const next = new Set(prev);
                  next.delete(slug);
                  return next;
                });
              }
            } else if (status === "failed") {
              const slug =
                typeof typedEvent.data.slug === "string" ? typedEvent.data.slug : undefined;

              if (slug && generatingSlugs.has(slug)) {
                const errorMsg =
                  typeof typedEvent.data.error === "string"
                    ? typedEvent.data.error
                    : "Unknown error";
                toast.error(`Failed to generate "${slug}": ${errorMsg}`);
                setGeneratingSlugs((prev) => {
                  const next = new Set(prev);
                  next.delete(slug);
                  return next;
                });
              }
            } else if (status === "finished") {
              const succeeded =
                typeof typedEvent.data.succeeded === "number" ? typedEvent.data.succeeded : 0;
              const failed =
                typeof typedEvent.data.failed === "number" ? typedEvent.data.failed : 0;
              const error =
                typeof typedEvent.data.error === "string" ? typedEvent.data.error : undefined;

              // Refresh assets list
              if (gameVersionData?.id) {
                queryClient.invalidateQueries({
                  queryKey: orpc.assets.getAssetsForGame.queryOptions({
                    input: { gameVersionId: gameVersionData.id },
                  }).queryKey,
                });
              }

              if (error) {
                toast.error(`Asset generation failed: ${error}`);
              } else if (failed > 0 && succeeded === 0) {
                toast.error(`All ${failed} asset(s) failed to generate`);
              } else if (failed > 0) {
                toast.warning(`Partial success: ${succeeded} succeeded, ${failed} failed`);
              } else if (succeeded > 1) {
                toast.success(`Successfully generated ${succeeded} assets!`);
              }

              setGeneratingSlugs(new Set());
            }
          }
        }
      } catch {
        // SSE stream error - silently ignore
      }
    }

    startStream();

    return () => {
      iterator?.return(undefined);
    };
  }, [gameId, generatingSlugs, gameVersionData?.id, queryClient]);

  const handleBulkGenerate = async (
    assets: Array<{ slug: string; description: string; artStyle?: string }>,
  ) => {
    if (!gameId) return;

    try {
      await generateAssetsMutation.mutateAsync({
        gameId,
        assets,
      });

      setGeneratingSlugs(new Set(assets.map((a) => a.slug)));
      setBulkModalOpen(false);
      toast.info(`Generating ${assets.length} asset${assets.length !== 1 ? "s" : ""}...`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to start generation";
      toast.error(errorMessage);
    }
  };

  const handleGenerateSingle = async (slug: string, customDescription?: string) => {
    if (!gameId) return;

    const description = customDescription || slug;

    setGeneratingSlugs((prev) => new Set(prev).add(slug));

    try {
      await generateAssetsMutation.mutateAsync({
        gameId,
        assets: [{ slug, description }],
      });
    } catch (error) {
      setGeneratingSlugs((prev) => {
        const next = new Set(prev);
        next.delete(slug);
        return next;
      });
      toast.error(`Failed to generate "${slug}"`, {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  const handleUpload = async (slug: string, file: File) => {
    if (!gameVersionData?.id) return;

    try {
      const { uploadUrl, assetUrl, gameVersionId } = await generateUploadUrlMutation.mutateAsync({
        gameId,
        slug,
        contentType: file.type,
      });

      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      await confirmUploadMutation.mutateAsync({
        gameId,
        gameVersionId,
        slug,
        url: assetUrl,
        mimeType: file.type,
      });

      queryClient.invalidateQueries({
        queryKey: orpc.assets.getAssetsForGame.queryOptions({
          input: { gameVersionId: gameVersionData.id },
        }).queryKey,
      });

      toast.success(`Asset "${slug}" uploaded successfully!`);
    } catch (error) {
      toast.error(`Failed to upload "${slug}"`, {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  // Build asset list with their sources
  const assets = React.useMemo(() => {
    const assetMap = new Map<
      string,
      {
        slug: string;
        source: string;
        hasCustom: boolean;
        previewUrl?: string;
        assetType: "image" | "sound";
        category: "in_game" | "sticker";
      }
    >();

    // Add required slugs from manifest
    assetsData?.requiredSlugs.forEach((slug) => {
      // Use API-provided type, or fallback to detecting sounds by slug pattern
      const apiAssetType = assetsData?.requiredAssetTypes?.[slug];
      const assetType: "image" | "sound" =
        apiAssetType || (slug.startsWith("sounds-") ? "sound" : "image");
      assetMap.set(slug, {
        slug,
        source: "Not provided",
        hasCustom: false,
        assetType,
        category: "in_game",
      });
    });

    // Add assets from prefab sets (skip sound sets)
    assetsData?.assetSets.forEach((set) => {
      // Skip sound asset sets entirely
      if (set.name.startsWith("sounds-")) return;

      set.items.forEach((item) => {
        const existing = assetMap.get(item.slug);
        if (existing) {
          existing.source = set.name;
          existing.previewUrl = item.signedUrl;
        } else {
          // This is a prefab asset not explicitly required but available
          assetMap.set(item.slug, {
            slug: item.slug,
            source: set.name,
            hasCustom: false,
            previewUrl: item.signedUrl,
            assetType: "image",
            category: "in_game",
          });
        }
      });
    });

    // Mark custom uploads (these override prefabs)
    assetsData?.assets.forEach((asset) => {
      const existing = assetMap.get(asset.slug);
      if (existing) {
        existing.hasCustom = true;
        existing.previewUrl = asset.url;
        existing.source = "Custom upload";
        existing.category = asset.category;
      } else {
        assetMap.set(asset.slug, {
          slug: asset.slug,
          source: "Custom upload",
          hasCustom: true,
          previewUrl: asset.url,
          assetType: asset.assetType === "sound" ? "sound" : "image",
          category: asset.category,
        });
      }
    });

    return Array.from(assetMap.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  }, [assetsData]);

  if (loadingVersion || loadingAssets) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Loading assets...</p>
      </div>
    );
  }

  if (!gameVersionData) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">No game version found</p>
      </div>
    );
  }

  // Filter to only show in-game image assets
  const imageAssets = assets.filter((a) => a.assetType === "image" && a.category === "in_game");

  return (
    <div className={isMobile ? "space-y-4" : "space-y-6"}>
      {/* Sub-tab switcher */}
      <div className="flex gap-2">
        <TabButton
          isActive={activeSubTab === "ingame"}
          onClick={() => setActiveSubTab("ingame")}
          icon={<Layers className="w-4 h-4" />}
        >
          In-Game
        </TabButton>
        <TabButton
          isActive={activeSubTab === "cover-art"}
          onClick={() => setActiveSubTab("cover-art")}
          icon={<Palette className="w-4 h-4" />}
        >
          Cover Art
        </TabButton>
        <TabButton
          isActive={activeSubTab === "start-screen"}
          onClick={() => setActiveSubTab("start-screen")}
          icon={<Monitor className="w-4 h-4" />}
        >
          Start Screen
        </TabButton>
      </div>

      {/* In-Game Assets Tab */}
      {activeSubTab === "ingame" && (
        <div className={isMobile ? "space-y-6" : "space-y-8"}>
          {gameData?.styleReferenceUrl && (
            <StyleReferenceIndicator url={gameData.styleReferenceUrl} isMobile={isMobile} />
          )}

          {assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <ImageIcon className="w-16 h-16 text-muted-foreground/50" />
              <p className="text-muted-foreground">No assets defined in this game's manifest</p>
            </div>
          ) : (
            imageAssets.length > 0 && (
              <div className={isMobile ? "space-y-3" : "space-y-4"}>
                <div className="flex items-center justify-between">
                  <h3
                    className={`${isMobile ? "text-base" : "text-lg"} font-semibold text-foreground`}
                  >
                    {imageAssets.length} images
                  </h3>
                  <Button
                    type="button"
                    variant="default"
                    size="icon"
                    className={`rounded-full border-0 bg-brand-primary text-white hover:bg-brand-primary/90 ${isMobile ? "size-8" : "size-10"}`}
                    onClick={() => setBulkModalOpen(true)}
                    disabled={generatingSlugs.size > 0}
                    title="Generate all images"
                  >
                    <Sparkles className={isMobile ? "w-4 h-4" : "w-5 h-5"} />
                  </Button>
                </div>
                <AssetsGrid isMobile={isMobile}>
                  {imageAssets.map((asset) => (
                    <LoomAssetCard
                      key={asset.slug}
                      asset={asset}
                      isGenerating={generatingSlugs.has(asset.slug)}
                      onGenerate={handleGenerateSingle}
                      onUpload={handleUpload}
                      isMobile={isMobile}
                    />
                  ))}
                </AssetsGrid>
              </div>
            )
          )}

          {/* Bulk Asset Generation Modal */}
          <GenerateAssetsModal
            open={bulkModalOpen}
            onOpenChange={setBulkModalOpen}
            availableSlugs={imageAssets.map((a) => a.slug)}
            onGenerate={handleBulkGenerate}
            isGenerating={generatingSlugs.size > 0}
          />
        </div>
      )}

      {/* Cover Art Tab */}
      {activeSubTab === "cover-art" && (
        <CoverArtSection
          gameId={gameId}
          gameSlug={gameSlug}
          isMobile={isMobile}
          onAddToChat={onAddToChat}
        />
      )}

      {/* Start Screen Tab */}
      {activeSubTab === "start-screen" && (
        <StartScreenSection
          gameId={gameId}
          gameSlug={gameSlug}
          onStartScreenConfigSaved={onStartScreenConfigSaved}
        />
      )}
    </div>
  );
}

// =============================================================================
// COVER ART SECTION
// =============================================================================

interface CoverArtSectionProps {
  gameId: number;
  gameSlug: string;
  isMobile?: boolean;
  onAddToChat?: (message: string) => void;
}

function CoverArtSection({
  gameId,
  gameSlug,
  isMobile = false,
  onAddToChat,
}: CoverArtSectionProps) {
  const { data: game, isLoading: loadingGame } = useQuery(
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
    <CoverArtEditor
      gameId={gameId}
      coverImageUrl={game?.coverImageUrl ?? null}
      onAddToChat={onAddToChat}
      variant="full"
      isMobile={isMobile}
    />
  );
}

// -----------------------------------------------------------------------------
// Shared Asset Grid
// -----------------------------------------------------------------------------

interface AssetsGridProps {
  isMobile?: boolean;
  children: React.ReactNode;
}

function AssetsGrid({ isMobile = false, children }: AssetsGridProps) {
  const classes = isMobile
    ? "grid grid-cols-2 gap-3"
    : "grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4";

  return <div className={classes}>{children}</div>;
}

// =============================================================================
// ASSET CARD
// =============================================================================

interface LoomAssetCardProps {
  asset: {
    slug: string;
    source: string;
    hasCustom: boolean;
    previewUrl?: string;
    assetType: "image" | "sound";
  };
  isGenerating: boolean;
  onGenerate: (slug: string, description?: string) => void;
  onUpload: (slug: string, file: File) => void;
  isMobile?: boolean;
}

function LoomAssetCard({
  asset,
  isGenerating,
  onGenerate,
  onUpload,
  isMobile = false,
}: LoomAssetCardProps) {
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);
  const [showDescribeDialog, setShowDescribeDialog] = React.useState(false);
  const [customDescription, setCustomDescription] = React.useState("");

  const isSound = asset.assetType === "sound";

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUpload(asset.slug, file);
    }
  };

  const handleDownload = () => {
    if (asset.previewUrl) {
      const link = document.createElement("a");
      link.href = asset.previewUrl;
      link.download = `${asset.slug}.${isSound ? "mp3" : "png"}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleDescribeAndGenerate = () => {
    onGenerate(asset.slug, customDescription.trim() || undefined);
    setShowDescribeDialog(false);
    setCustomDescription("");
  };

  // Reset image state when URL changes
  React.useEffect(() => {
    if (asset.previewUrl) {
      setImageLoaded(false);
      setImageError(false);
    }
  }, [asset.previewUrl]);

  return (
    <>
      <div
        className={`border border-border ${isMobile ? "rounded-md" : "rounded-lg"} overflow-hidden bg-card`}
      >
        {/* Asset preview */}
        <div
          className={`aspect-square bg-muted flex items-center justify-center relative ${asset.previewUrl && !isGenerating && !isSound ? "cursor-pointer" : ""}`}
          onClick={asset.previewUrl && !isGenerating && !isSound ? handleDownload : undefined}
        >
          {isGenerating ? (
            <div className="absolute inset-0 bg-brand-primary/10 overflow-hidden">
              <div className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-brand-primary/20 to-transparent animate-shimmer" />
            </div>
          ) : isSound ? (
            <div className="flex flex-col items-center justify-center gap-3 p-4 w-full h-full">
              <Music className="w-10 h-10 text-muted-foreground" />
              {asset.previewUrl ? (
                <audio
                  src={asset.previewUrl}
                  controls
                  className="w-full max-w-[180px]"
                  aria-label={`${asset.slug} sound`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <track kind="captions" />
                </audio>
              ) : (
                <span className="text-xs text-muted-foreground">No sound uploaded</span>
              )}
            </div>
          ) : asset.previewUrl && !imageError ? (
            <>
              {!imageLoaded && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-border border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              <img
                src={asset.previewUrl}
                alt={asset.slug}
                className={`w-full h-full object-cover ${imageLoaded ? "opacity-100" : "opacity-0"}`}
                onLoad={() => setImageLoaded(true)}
                onError={() => {
                  setImageError(true);
                  setImageLoaded(false);
                }}
                key={asset.previewUrl}
              />
            </>
          ) : (
            <ImageIcon className="w-12 h-12 text-muted-foreground" />
          )}

          {/* Custom badge */}
          {asset.hasCustom && !isGenerating && (
            <div className="absolute top-2 right-2 bg-green-600 text-white text-xs px-2 py-0.5 rounded-full">
              Custom
            </div>
          )}
        </div>

        {/* Asset info and actions */}
        <div className={`${isMobile ? "p-1.5" : "p-2"} flex items-start justify-between gap-1`}>
          <div className="min-w-0 flex-1">
            <h4
              className={`${isMobile ? "text-xs" : "text-sm"} font-medium text-foreground truncate`}
            >
              {startCase(asset.slug)}
            </h4>
            {!isMobile && <p className="text-xs text-muted-foreground truncate">{asset.source}</p>}
          </div>

          {!isGenerating && (
            <div className="flex items-center gap-0.5 shrink-0">
              {/* Generate button - only for images */}
              {!isSound && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={`text-muted-foreground hover:text-foreground ${isMobile ? "size-6" : "size-7"}`}
                  onClick={() => setShowDescribeDialog(true)}
                  title="Generate image"
                >
                  <Sparkles className={isMobile ? "w-3.5 h-3.5" : "w-4 h-4"} />
                </Button>
              )}

              {/* Upload button */}
              <label
                className={`cursor-pointer ${isMobile ? "p-0.5" : "p-1"} text-muted-foreground hover:text-foreground transition-colors`}
              >
                <Upload className={isMobile ? "w-3.5 h-3.5" : "w-4 h-4"} />
                <input
                  type="file"
                  accept={isSound ? "audio/*" : "image/*"}
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Describe Dialog - only for images */}
      {!isSound && (
        <Dialog open={showDescribeDialog} onOpenChange={setShowDescribeDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Describe {startCase(asset.slug)}</DialogTitle>
              <DialogDescription>
                Provide a custom description for this asset to generate a more specific image.
              </DialogDescription>
            </DialogHeader>

            <DialogBody>
              <Textarea
                placeholder="e.g., a golden treasure chest, a magic sword, a dragon..."
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                className="min-h-[100px]"
              />
            </DialogBody>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDescribeDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleDescribeAndGenerate}>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
