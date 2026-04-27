import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { GameScrollRow, gameToFeedItem, InfiniteGameRows } from "@/components/GameList";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { PageContainer } from "@/components/ui/page-container";
import { SearchInput } from "@/components/ui/search-input";
import { useSavedGameIds } from "@/hooks/useSavedGameIds";
import { orpc, orpcClient } from "@/lib/api";

export function DiscoverMode() {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);

  const content = (
    <div className="flex flex-col">
      <IOSInstallBanner />
      <DiscoverFeed
        search={debouncedSearch || undefined}
        onSearchChange={setSearchInput}
        searchValue={searchInput}
      />
    </div>
  );

  return <PageContainer showFooter={false}>{content}</PageContainer>;
}

interface DiscoverFeedProps {
  search?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
}

function DiscoverFeed({ search, searchValue, onSearchChange }: DiscoverFeedProps) {
  const queryClient = useQueryClient();
  const savedGameIds = useSavedGameIds();
  const { data: featuredGames = [], isLoading: loadingFeatured } = useQuery(
    orpc.games.listFeaturedGames.queryOptions({
      input: { search, limit: 50 },
    }),
  );
  const saveMutation = useMutation({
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

  const featuredItems = featuredGames.map((game) =>
    gameToFeedItem(game, savedGameIds.has(game.id)),
  );
  const handleToggleSave = (gameId: number, currentlySaved: boolean) => {
    saveMutation.mutate({ gameId, save: !currentlySaved });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-8">
        <SearchInput
          value={searchValue}
          onChange={onSearchChange}
          placeholder="Search games..."
          className="hidden max-w-md min-[450px]:block"
        />

        <GameScrollRow
          title="Featured"
          items={featuredItems}
          loading={loadingFeatured}
          onToggleSave={handleToggleSave}
          hideTitleOnSmallestMobile
        />

        <section>
          <h2 className="text-lg font-heading text-foreground mb-3 max-[449px]:hidden">
            Community Games
          </h2>
          <InfiniteGameRows search={search} />
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// iOS Install Banner
// ---------------------------------------------------------------------------

const IOS_INSTALL_DISMISSED_KEY = "ios-install-banner-dismissed";

function isIOSSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua);
  const isSafari = !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isIOS && isSafari;
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

function IOSInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      isIOSSafari() &&
      !isStandalone() &&
      localStorage.getItem(IOS_INSTALL_DISMISSED_KEY) !== "1"
    ) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(IOS_INSTALL_DISMISSED_KEY, "1");
    setVisible(false);
  };

  return (
    <div className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
      <div className="w-10 h-10 shrink-0 rounded-lg bg-foreground/5 flex items-center justify-center">
        <Logo className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">Add Fifth Door to your Home Screen</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Tap <ShareIcon className="inline w-3.5 h-3.5 -mt-0.5" /> then "Add to Home Screen"
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={dismiss}
        className="-m-1 size-7 text-muted-foreground hover:text-foreground"
      >
        <X className="w-4 h-4" />
      </Button>
    </div>
  );
}
