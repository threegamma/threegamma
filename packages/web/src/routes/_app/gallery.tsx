import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  type GalleryGame,
  GalleryGameRow,
  getVisibility,
  isReferenceGame,
} from "@/components/loom-app/GalleryGameRow";
import { MobileAppShell } from "@/components/loom-app/MobileAppShell";
import type { GameVisibility } from "@/components/loom-app/VisibilitySlider";
import { PageContainer } from "@/components/ui/page-container";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { orpc } from "@/lib/api";
import { useIsAdmin } from "@/lib/auth";

type VisibilityFilter = "all" | "featured" | "published_and_featured";
type EntryType = "all" | "reference" | "games";
type SortOption = "newest" | "az";

interface SessionOnly {
  kind: "session";
  id: string;
  title: string;
  creatorUsername: string | null;
  updatedAt: Date;
}

type GalleryEntry = { kind: "game"; data: GalleryGame } | SessionOnly;

function GalleryPage() {
  const userIsAdmin = useIsAdmin();

  if (!userIsAdmin) {
    return <Navigate to="/" />;
  }

  return <GalleryContent />;
}

function GalleryContent() {
  const isMobile = useIsMobile();
  const [searchQuery, setSearchQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");
  const [authorFilter, setAuthorFilter] = useState("all");
  const [entryTypeFilter, setEntryTypeFilter] = useState<EntryType>("all");
  const [sortOption, setSortOption] = useState<SortOption>("newest");
  const queryClient = useQueryClient();

  const { data: galleryData, isLoading } = useQuery(
    orpc.admin.listGalleryEntries.queryOptions({
      input: { search: searchQuery || undefined, includeSystemOwned: true },
    }),
  );

  const setVisibilityMutation = useMutation(orpc.admin.setGameVisibility.mutationOptions());

  const entries: GalleryEntry[] = useMemo(() => {
    if (!galleryData) return [];

    const gameEntries: GalleryEntry[] = galleryData.games.map((g) => ({
      kind: "game" as const,
      data: g,
    }));

    const sessionOnlyEntries: GalleryEntry[] = galleryData.orphanSessions.map((s) => ({
      kind: "session" as const,
      id: s.id,
      title: s.title,
      creatorUsername: s.creatorUsername,
      updatedAt: s.updatedAt,
    }));

    return [...gameEntries, ...sessionOnlyEntries];
  }, [galleryData]);

  const authors = useMemo(() => {
    const unique = new Set<string>();
    for (const entry of entries) {
      if (entry.kind === "game") {
        const name = entry.data.ownerUsername || entry.data.ownerUserId;
        if (name) unique.add(name);
      } else {
        if (entry.creatorUsername) unique.add(entry.creatorUsername);
      }
    }
    return Array.from(unique).sort();
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let filtered = entries;

    if (entryTypeFilter === "reference") {
      filtered = filtered.filter((e) => e.kind === "game" && isReferenceGame(e.data));
    } else if (entryTypeFilter === "games") {
      filtered = filtered.filter((e) => e.kind === "game");
    }

    if (visibilityFilter === "featured") {
      filtered = filtered.filter(
        (e) => e.kind === "session" || getVisibility(e.data) === "featured",
      );
    } else if (visibilityFilter === "published_and_featured") {
      filtered = filtered.filter((e) => {
        if (e.kind === "session") return true;
        const v = getVisibility(e.data);
        return v === "published" || v === "featured";
      });
    }

    if (authorFilter !== "all") {
      filtered = filtered.filter((e) => {
        if (e.kind === "game") {
          return (e.data.ownerUsername || e.data.ownerUserId) === authorFilter;
        }
        return e.creatorUsername === authorFilter;
      });
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter((e) => {
        if (e.kind === "game") return true;
        return e.title.toLowerCase().includes(q);
      });
    }

    const copy = [...filtered];
    copy.sort((a, b) => {
      if (sortOption === "az") {
        if (a.kind !== b.kind) return a.kind === "game" ? -1 : 1;

        if (a.kind === "game" && b.kind === "game") {
          return a.data.title.localeCompare(b.data.title);
        }

        if (a.kind === "session" && b.kind === "session") {
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }

        return 0;
      }
      const aDate = a.kind === "game" ? a.data.updatedAt : a.updatedAt;
      const bDate = b.kind === "game" ? b.data.updatedAt : b.updatedAt;
      return new Date(bDate).getTime() - new Date(aDate).getTime();
    });
    return copy;
  }, [entries, visibilityFilter, authorFilter, entryTypeFilter, searchQuery, sortOption]);

  const handleVisibilityChange = async (gameId: number, visibility: GameVisibility) => {
    try {
      await setVisibilityMutation.mutateAsync({ gameId, visibility });
      queryClient.invalidateQueries({ queryKey: orpc.admin.listGalleryEntries.key() });
      queryClient.invalidateQueries({ queryKey: orpc.games.listFeaturedGames.key() });
      queryClient.invalidateQueries({ queryKey: orpc.games.listCommunityGames.key() });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update visibility");
    }
  };

  const gameCount = filteredEntries.filter((e) => e.kind === "game").length;
  const sessionCount = filteredEntries.filter((e) => e.kind === "session").length;

  const filters = (
    <div className="grid grid-cols-2 sm:flex sm:flex-row sm:items-center gap-2 sm:gap-3">
      <Select value={entryTypeFilter} onValueChange={(v) => setEntryTypeFilter(v as EntryType)}>
        <SelectTrigger className="sm:w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All entries</SelectItem>
          <SelectItem value="reference">Reference Games</SelectItem>
          <SelectItem value="games">Games only</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={visibilityFilter}
        onValueChange={(v) => setVisibilityFilter(v as VisibilityFilter)}
      >
        <SelectTrigger className="sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          <SelectItem value="featured">Featured only</SelectItem>
          <SelectItem value="published_and_featured">Published & Featured</SelectItem>
        </SelectContent>
      </Select>
      <Select value={authorFilter} onValueChange={setAuthorFilter}>
        <SelectTrigger className="sm:w-44">
          <SelectValue placeholder="All authors" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All authors</SelectItem>
          {authors.map((a) => (
            <SelectItem key={a} value={a}>
              {a}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={sortOption} onValueChange={(v) => setSortOption(v as SortOption)}>
        <SelectTrigger className="sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="newest">Sort: Newest</SelectItem>
          <SelectItem value="az">Sort: A-Z</SelectItem>
        </SelectContent>
      </Select>
      <SearchInput
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Search..."
        className="col-span-2 sm:col-span-1 sm:w-72"
      />
    </div>
  );

  const list = isLoading ? (
    <div className="space-y-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
      ))}
    </div>
  ) : (
    <div className="space-y-2">
      {filteredEntries.map((entry) =>
        entry.kind === "game" ? (
          <GalleryGameRow
            key={`game-${entry.data.id}`}
            game={entry.data}
            onVisibilityChange={handleVisibilityChange}
          />
        ) : (
          <SessionOnlyRow key={`session-${entry.id}`} session={entry} />
        ),
      )}
      {filteredEntries.length === 0 && (
        <p className="text-sm text-muted-foreground">No entries found</p>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <MobileAppShell variant="page">
        <div className="h-full overflow-y-auto">
          <div className="sticky top-0 z-10 px-4 pt-4 pb-3 bg-background border-b border-border space-y-3">
            <div>
              <h2 className="text-lg font-heading text-foreground">Gallery</h2>
              <p className="text-sm text-muted-foreground">
                {gameCount} games{sessionCount > 0 ? ` · ${sessionCount} sessions` : ""}
              </p>
            </div>
            {filters}
          </div>
          <div className="p-4 space-y-2 pb-safe">{list}</div>
        </div>
      </MobileAppShell>
    );
  }

  return (
    <PageContainer className="min-h-0 max-w-none px-0 py-0">
      <div className="h-full font-body flex flex-col bg-background">
        <div className="shrink-0 border-b border-border px-4 py-4 md:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-heading text-foreground">Gallery</h2>
              <p className="text-sm text-muted-foreground">
                {gameCount} games{sessionCount > 0 ? ` · ${sessionCount} sessions` : ""}
              </p>
            </div>
            {filters}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6 lg:px-8 lg:py-8">
          {list}
        </div>
      </div>
    </PageContainer>
  );
}

function SessionOnlyRow({ session }: { session: SessionOnly }) {
  return (
    <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-lg p-3 hover:bg-accent/50 transition-colors">
      <div className="shrink-0 w-14 h-[4.5rem] rounded-md overflow-hidden bg-muted flex items-center justify-center">
        <MessageSquare className="w-5 h-5 text-muted-foreground" />
      </div>

      <div className="flex-1 basis-40 min-w-0">
        <span className="font-medium text-sm text-foreground truncate block">{session.title}</span>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {session.creatorUsername || "Unknown"} · Session only (no game)
        </p>
      </div>

      <Link
        to="/sessions/$id/$tab"
        params={{ id: String(session.id), tab: "chat" }}
        className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-accent border border-border transition-colors"
        title="Open session"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        Session
      </Link>
    </div>
  );
}

export const Route = createFileRoute("/_app/gallery")({
  component: GalleryPage,
});
