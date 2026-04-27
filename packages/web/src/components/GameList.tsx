import type { Game, PuzzleFeedItem } from "@fifth-door/schemas";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameTile } from "@/components/GameTile";
import { useSavedGameIds } from "@/hooks/useSavedGameIds";
import { orpc, orpcClient } from "@/lib/api";

// ---------------------------------------------------------------------------
// Shared save mutation hook
// ---------------------------------------------------------------------------

function useSaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ gameId, save }: { gameId: number; save: boolean }) => {
      if (save) {
        await orpcClient.savedGames.save({ gameId });
      } else {
        await orpcClient.savedGames.unsave({ gameId });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.games.listCommunityGames.key() });
      queryClient.invalidateQueries({ queryKey: orpc.games.listFeaturedGames.key() });
      queryClient.invalidateQueries({ queryKey: orpc.savedGames.list.key() });
    },
  });
}

function useToggleSave() {
  const saveMutation = useSaveMutation();

  return useCallback(
    (gameId: number, currentlySaved: boolean) => {
      saveMutation.mutate({ gameId, save: !currentlySaved });
    },
    [saveMutation],
  );
}

// ---------------------------------------------------------------------------
// Game → PuzzleFeedItem adapter
// ---------------------------------------------------------------------------

export function gameToFeedItem(game: Game, isSaved = false): PuzzleFeedItem {
  return {
    id: game.id,
    slug: game.slug,
    title: game.title,
    subtitle: game.subtitle,
    coverImageUrl: game.coverImageUrl ?? null,
    chromeColor: game.chromeColor ?? null,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    estimatedDurationMinutes: game.estimatedDurationMinutes,
    ownerUsername: game.ownerUsername,
    ownerAvatarUrl: game.ownerAvatarUrl ?? null,
    playStyle: game.playStyle ?? "freeplay",
    leaderboardMode: game.leaderboardMode ?? null,
    tags: [],
    isSaved,
    isCompleted: false,
    lastScore: null,
  };
}

// ---------------------------------------------------------------------------
// Tile layout
// ---------------------------------------------------------------------------

const DISCOVER_LIST_CLASS = "flex flex-wrap content-start gap-2";
const DISCOVER_TILE_CLASS =
  "max-[449px]:w-full max-[449px]:max-w-none max-[449px]:aspect-auto max-[449px]:min-h-[calc(100svh-11rem)]";
const DISCOVER_SKELETON_CLASS =
  "rounded-xl bg-muted animate-pulse aspect-[3/4.4] w-54 md:w-66 max-[449px]:w-full max-[449px]:aspect-auto max-[449px]:min-h-[calc(100svh-11rem)]";

function TileSkeleton() {
  return <div className={DISCOVER_SKELETON_CLASS} />;
}

// ---------------------------------------------------------------------------
// GameScrollRow — wrapping row of fixed-size tiles with optional title
// ---------------------------------------------------------------------------

interface GameScrollRowProps {
  title?: ReactNode;
  items: PuzzleFeedItem[];
  loading?: boolean;
  onToggleSave?: (gameId: number, currentlySaved: boolean) => void;
  hideTitleOnSmallestMobile?: boolean;
}

export function GameScrollRow({
  title,
  items,
  loading,
  onToggleSave,
  hideTitleOnSmallestMobile,
}: GameScrollRowProps) {
  return (
    <section>
      {title && (
        <h2
          className={`text-lg font-heading text-foreground mb-3 ${
            hideTitleOnSmallestMobile ? "max-[449px]:hidden" : ""
          }`}
        >
          {title}
        </h2>
      )}
      <div className={DISCOVER_LIST_CLASS}>
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <TileSkeleton key={i} />)
          : items.map((item) => (
              <GameTile
                key={item.id}
                item={item}
                onToggleSave={onToggleSave}
                className={DISCOVER_TILE_CLASS}
              />
            ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// InfiniteGameRows — GameScrollRow with cursor-based infinite scroll
// ---------------------------------------------------------------------------

interface InfiniteGameRowsProps {
  search?: string;
}

export function InfiniteGameRows({ search }: InfiniteGameRowsProps) {
  const queryClient = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [allItems, setAllItems] = useState<PuzzleFeedItem[]>([]);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const prefetchedGameIdsRef = useRef<Set<number>>(new Set());
  const handleToggleSave = useToggleSave();
  const savedGameIds = useSavedGameIds();
  const pageSize = 20;

  // biome-ignore lint/correctness/useExhaustiveDependencies: search is an intentional trigger to reset pagination state
  useEffect(() => {
    setOffset(0);
    setAllItems([]);
  }, [search]);

  const { isLoading, isFetching, data } = useQuery({
    ...orpc.games.listCommunityGames.queryOptions({
      input: { limit: pageSize, offset, search },
    }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!data?.length) return;
    const pageItems = data.map((game) => gameToFeedItem(game, savedGameIds.has(game.id)));
    if (offset === 0) {
      setAllItems(pageItems);
      return;
    }
    setAllItems((prev) => {
      const existing = new Set(prev.map((i) => i.id));
      const newItems = pageItems.filter((i) => !existing.has(i.id));
      if (newItems.length === 0) return prev;
      return [...prev, ...newItems];
    });
  }, [offset, data, savedGameIds]);

  const currentPageItems =
    data?.map((game) => gameToFeedItem(game, savedGameIds.has(game.id))) ?? [];
  const displayItems = offset === 0 ? currentPageItems : allItems;
  const hasMore = currentPageItems.length === pageSize;

  useEffect(() => {
    if (displayItems.length === 0) return;
    const newItems = displayItems.filter((item) => !prefetchedGameIdsRef.current.has(item.id));
    if (newItems.length === 0) return;
    newItems.forEach((item) => {
      prefetchedGameIdsRef.current.add(item.id);
      queryClient.prefetchQuery({
        ...orpc.games.getById.queryOptions({ input: { id: item.id } }),
        staleTime: 5 * 60 * 1000,
      });
    });
  }, [displayItems, queryClient]);

  const loadMore = useCallback(() => {
    if (!hasMore || isFetching) return;
    setOffset((currentOffset) => currentOffset + pageSize);
  }, [hasMore, isFetching]);

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) observerRef.current.disconnect();
      if (!node || !hasMore) return;

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            loadMore();
          }
        },
        { rootMargin: "600px 0px" },
      );
      observerRef.current.observe(node);
    },
    [hasMore, loadMore],
  );

  if (isLoading && displayItems.length === 0) {
    return (
      <div className={DISCOVER_LIST_CLASS}>
        {Array.from({ length: 10 }).map((_, i) => (
          <TileSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (displayItems.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground px-4 text-center">
        <p>No games found. Check back soon!</p>
      </div>
    );
  }

  return (
    <>
      <div className={DISCOVER_LIST_CLASS}>
        {displayItems.map((item) => (
          <GameTile
            key={item.id}
            item={item}
            onToggleSave={handleToggleSave}
            className={DISCOVER_TILE_CLASS}
          />
        ))}
      </div>
      {hasMore && <div ref={sentinelRef} className="h-1 w-full" />}
      {isLoading && (
        <div className={`${DISCOVER_LIST_CLASS} mt-4`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <TileSkeleton key={i} />
          ))}
        </div>
      )}
    </>
  );
}
