import type { GameBySlug } from "@fifth-door/schemas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { AssetCard } from "@/components/AssetCard";
import { GenerateAssetsModal } from "@/components/GenerateAssetsModal";
import { StyleReferenceIndicator } from "@/components/StyleReferenceIndicator";
import { Button } from "@/components/ui/button";
import { orpc, orpcClient } from "@/lib/api";

interface AssetsTabProps {
  gameId: string;
  gameData: GameBySlug | null | undefined;
  isGenerating?: boolean;
  defaultArtStyle?: string;
  defaultTheme?: string;
}

export function AssetsTab({
  gameId,
  gameData,
  isGenerating,
  defaultArtStyle,
  defaultTheme,
}: AssetsTabProps) {
  const queryClient = useQueryClient();
  const [bulkModalOpen, setBulkModalOpen] = React.useState(false);
  const [generatingSlugs, setGeneratingSlugs] = React.useState<Set<string>>(new Set());

  const { data: gameVersionData } = useQuery(
    orpc.games.getGameVersion.queryOptions({ input: { gameId } }),
  );

  const { data: assetsData, isLoading } = useQuery({
    ...orpc.assets.getAssetsForGame.queryOptions({
      input: { gameVersionId: gameVersionData?.id || 0 },
    }),
    enabled: !!gameVersionData?.id,
  });

  const generateAssetsMutation = useMutation(orpc.assets.generateAssets.mutationOptions());
  const generateUploadUrlMutation = useMutation(orpc.assets.generateUploadUrl.mutationOptions());
  const confirmUploadMutation = useMutation(orpc.assets.confirmUpload.mutationOptions());

  // Listen for asset generation SSE events
  React.useEffect(() => {
    if (!gameData?.id || generatingSlugs.size === 0) return;

    const currentGameId = gameData.id;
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
                // Individual asset failure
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
              // Overall job completion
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

              // Show appropriate notification for bulk operations
              if (error) {
                toast.error(`Asset generation failed: ${error}`);
              } else if (failed > 0 && succeeded === 0) {
                toast.error(`All ${failed} asset(s) failed to generate`);
              } else if (failed > 0) {
                toast.warning(`Partial success: ${succeeded} succeeded, ${failed} failed`);
              } else if (succeeded > 1) {
                // Only show completion toast for bulk operations (more than 1 asset)
                toast.success(`Successfully generated ${succeeded} assets!`);
              }

              // Clear all generating slugs when job completes
              setGeneratingSlugs(new Set());
            }
          }
        }
      } catch (error) {
        console.error("SSE stream error:", error);
      }
    }

    startStream();

    return () => {
      iterator?.return(undefined);
    };
  }, [gameData, generatingSlugs, gameVersionData?.id, queryClient]);

  const handleBulkGenerate = async (
    assets: Array<{ slug: string; description: string; artStyle?: string }>,
  ) => {
    if (!gameData?.id) return;

    try {
      await generateAssetsMutation.mutateAsync({
        gameId: gameData.id,
        assets,
      });

      setGeneratingSlugs(new Set(assets.map((a) => a.slug)));
      setBulkModalOpen(false);
      toast.info(`Generating ${assets.length} asset${assets.length !== 1 ? "s" : ""}...`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to start generation";
      toast.error(errorMessage);
      console.error(error);
    }
  };

  const handleGenerateSingle = async (slug: string, customDescription?: string) => {
    if (!gameData?.id) return;

    const description = customDescription || `${slug} with ${defaultTheme || ""} theme`;

    setGeneratingSlugs((prev) => new Set(prev).add(slug));

    try {
      await generateAssetsMutation.mutateAsync({
        gameId: gameData.id,
        assets: [{ slug, description, artStyle: defaultArtStyle }],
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
    if (!gameData?.id || !gameVersionData?.id) return;

    try {
      const { uploadUrl, assetUrl, gameVersionId } = await generateUploadUrlMutation.mutateAsync({
        gameId: gameData.id,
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
        gameId: gameData.id,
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

  // Build required assets with their sources and upload status
  // MUST be before any early returns (Rules of Hooks)
  const requiredAssets = React.useMemo(() => {
    const assetMap = new Map<
      string,
      {
        slug: string;
        source: string;
        hasCustom: boolean;
        assetId?: number;
        previewUrl?: string;
        assetType: "image" | "sound";
      }
    >();

    // Start with all required slugs from the game's asset manifest (no source yet)
    assetsData?.requiredSlugs.forEach((slug) => {
      const assetType = assetsData?.requiredAssetTypes?.[slug] || "image";
      assetMap.set(slug, {
        slug,
        source: "Not provided",
        hasCustom: false,
        assetType,
      });
    });

    // Mark which slugs come from asset sets
    assetsData?.assetSets.forEach((set) => {
      set.items.forEach((item) => {
        const existing = assetMap.get(item.slug);
        if (existing) {
          existing.source = set.name;
          existing.previewUrl = item.signedUrl;
        }
      });
    });

    // Mark which ones have custom game-specific uploads
    assetsData?.assets.forEach((asset) => {
      const existing = assetMap.get(asset.slug);
      if (existing) {
        existing.hasCustom = true;
        existing.assetId = asset.id;
        existing.previewUrl = asset.url;
        existing.source = "Custom upload";
      }
    });

    return Array.from(assetMap.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  }, [assetsData]);

  if (isLoading) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Loading assets...</p>
      </div>
    );
  }

  if (!gameData || !gameVersionData) {
    return null;
  }

  // Show generating state if game is generating and assets are not defined yet
  if (isGenerating && assetsData?.gameAssetsStatus === "not_defined") {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="flex gap-1">
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:0.2s]" />
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:0.4s]" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">Generating Assets</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-6 space-y-6">
      {gameData?.styleReferenceUrl && <StyleReferenceIndicator url={gameData.styleReferenceUrl} />}

      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">
          {requiredAssets.filter((a) => a.assetType === "image").length} images
        </h3>
        {requiredAssets.filter((a) => a.assetType === "image").length > 0 && (
          <Button
            type="button"
            variant="default"
            size="icon"
            className="rounded-full border-0 bg-brand-primary text-white hover:bg-brand-primary/90"
            onClick={() => setBulkModalOpen(true)}
            disabled={generatingSlugs.size > 0}
            title="Generate all images"
          >
            <Sparkles className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* Required Assets List */}
      {requiredAssets.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {requiredAssets.map((asset) => (
            <AssetCard
              key={asset.slug}
              slug={asset.slug}
              imageUrl={asset.previewUrl}
              assetType={asset.assetType}
              isGenerating={generatingSlugs.has(asset.slug)}
              onGenerate={handleGenerateSingle}
              onUpload={handleUpload}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <p className="text-muted-foreground mb-2">No custom assets needed</p>
          <p className="text-xs text-muted-foreground">This game uses default assets only</p>
        </div>
      )}

      {/* Bulk Asset Generation Modal - Only for image assets */}
      <GenerateAssetsModal
        open={bulkModalOpen}
        onOpenChange={setBulkModalOpen}
        availableSlugs={requiredAssets.filter((a) => a.assetType === "image").map((a) => a.slug)}
        onGenerate={handleBulkGenerate}
        isGenerating={generatingSlugs.size > 0}
        defaultArtStyle={defaultArtStyle}
        defaultTheme={defaultTheme}
      />
    </div>
  );
}
