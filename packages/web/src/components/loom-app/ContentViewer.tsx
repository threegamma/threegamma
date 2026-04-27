import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Database,
  Loader2,
  Sparkles,
} from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { orpcClient } from "@/lib/api";
import { DailyCalendar } from "./DailyCalendar";
import { DemonstrationsModal } from "./DemonstrationsModal";
import { ManualContentCreator } from "./ManualContentCreator";
import { PuzzleContentEditor } from "./PuzzleContentEditor";
import type { LoomSessionId } from "./studio/types";
import { WeekContentReviewModal } from "./WeekContentReviewModal";

interface ContentItem {
  id: number;
  contentType: string;
  key: string | null;
  createdAt: Date;
  preview: string;
}

interface PlayerContentItem {
  id: number;
  playerId: string;
  contentType: string;
  key: string | null;
  createdAt: Date;
  preview: string;
}

interface ContentDetail {
  id: number;
  gameId: number;
  contentType: string;
  key: string | null;
  content?: unknown;
  createdAt: Date;
}

interface ContentViewerProps {
  sessionId: LoomSessionId;
  /** Callback to playtest the game with a specific date's content */
  onPlaytestDate?: (date: string) => void;
}

interface ContentItemProps {
  item: ContentItem;
  isExpanded: boolean;
  onToggleExpand: () => void;
  loadingDetail: number | null;
  detail: ContentDetail | undefined;
  isGenerating: boolean;
  isGenerationDisabled: boolean;
  onRegenerate: (e: React.MouseEvent) => void;
}

function ContentItem({
  item,
  isExpanded,
  onToggleExpand,
  loadingDetail,
  detail,
  isGenerating,
  isGenerationDisabled,
  onRegenerate,
}: ContentItemProps) {
  return (
    <div className="bg-card rounded-lg border border-border">
      <Button
        type="button"
        variant="ghost"
        onClick={onToggleExpand}
        className="h-auto w-full justify-start gap-3 p-3 text-left font-normal hover:bg-accent"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">{item.contentType}</span>
            {item.key && (
              <span className="text-xs bg-blue-600/30 text-blue-300 px-2 py-0.5 rounded">
                {item.key}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground truncate">{item.preview}</p>
        </div>
        <span className="text-xs text-muted-foreground shrink-0">#{item.id}</span>
      </Button>

      {isExpanded && (
        <div className="border-t border-border">
          <div className="p-3 border-b border-border flex items-center justify-end">
            <Button
              onClick={(e) => {
                e.stopPropagation();
                onRegenerate(e);
              }}
              disabled={isGenerationDisabled}
              variant="secondary"
              size="sm"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {isGenerating ? "Regenerating..." : "Regenerate"}
            </Button>
          </div>
          <div className="p-3">
            {loadingDetail === item.id ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Loading...</span>
              </div>
            ) : detail ? (
              <pre className="text-xs text-foreground overflow-x-auto whitespace-pre-wrap bg-background rounded p-3 max-h-96 overflow-y-auto">
                {JSON.stringify(detail.content, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-muted-foreground">Failed to load details</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface DailyGameLoadingStateProps {
  message?: string;
}

function DailyGameLoadingState({ message = "Loading puzzle..." }: DailyGameLoadingStateProps) {
  return (
    <div className="bg-card rounded-lg border border-border p-6 text-center">
      <Loader2 className="w-8 h-8 animate-spin text-muted-foreground mx-auto" />
      <p className="text-sm text-muted-foreground mt-2">{message}</p>
    </div>
  );
}

interface DailyGameFailedStateProps {
  message?: string;
}

function DailyGameFailedState({
  message = "Failed to load puzzle content",
}: DailyGameFailedStateProps) {
  return (
    <div className="bg-card rounded-lg border border-border p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

interface DailyGameNoContentStateProps {
  sessionId: LoomSessionId;
  contentType: string;
  selectedDate: string;
  onContentCreated: () => void;
}

function DailyGameNoContentState({
  sessionId,
  contentType,
  selectedDate,
  onContentCreated,
}: DailyGameNoContentStateProps) {
  return (
    <ManualContentCreator
      sessionId={sessionId}
      contentType={contentType}
      targetDate={selectedDate}
      onContentCreated={onContentCreated}
    />
  );
}

interface DailyGameContentEditorProps {
  contentId: number;
  date: string;
  content: unknown;
  sessionId: LoomSessionId;
  onContentUpdate: (updatedContent: unknown) => void;
  onPlaytestDate?: (date: string) => void;
}

function DailyGameContentEditor({
  contentId,
  date,
  content,
  sessionId,
  onContentUpdate,
  onPlaytestDate,
}: DailyGameContentEditorProps) {
  return (
    <PuzzleContentEditor
      contentId={contentId}
      date={date}
      content={content}
      sessionId={sessionId}
      onContentUpdate={onContentUpdate}
      onPlaytestDate={onPlaytestDate}
    />
  );
}

interface DailyGameContentDisplayProps {
  selectedDateContent: ContentItem | null;
  selectedDate: string;
  loadingDetail: number | null;
  detailCache: Record<number, ContentDetail>;
  sessionId: LoomSessionId;
  contentType: string;
  onContentCreated: () => void;
  onContentUpdate: (contentId: number, updatedContent: unknown) => void;
  onPlaytestDate?: (date: string) => void;
}

function DailyGameContentDisplay({
  selectedDateContent,
  selectedDate,
  loadingDetail,
  detailCache,
  sessionId,
  contentType,
  onContentCreated,
  onContentUpdate,
  onPlaytestDate,
}: DailyGameContentDisplayProps) {
  if (!selectedDateContent) {
    return (
      <DailyGameNoContentState
        sessionId={sessionId}
        contentType={contentType}
        selectedDate={selectedDate}
        onContentCreated={onContentCreated}
      />
    );
  }

  if (loadingDetail === selectedDateContent.id) {
    return <DailyGameLoadingState />;
  }

  const detail = detailCache[selectedDateContent.id];
  if (!detail) {
    return <DailyGameFailedState />;
  }

  return (
    <DailyGameContentEditor
      contentId={selectedDateContent.id}
      date={selectedDate}
      content={detail.content}
      sessionId={sessionId}
      onContentUpdate={(updatedContent) => onContentUpdate(selectedDateContent.id, updatedContent)}
      onPlaytestDate={onPlaytestDate}
    />
  );
}

interface StandardGameContentListProps {
  items: ContentItem[];
  expandedId: number | null;
  loadingDetail: number | null;
  detailCache: Record<number, ContentDetail>;
  generatingContentId: number | null;
  onToggleExpand: (id: number) => void;
  onRegenerate: (id: number, e: React.MouseEvent) => void;
}

function StandardGameContentList({
  items,
  expandedId,
  loadingDetail,
  detailCache,
  generatingContentId,
  onToggleExpand,
  onRegenerate,
}: StandardGameContentListProps) {
  return (
    <>
      {items.map((item) => (
        <ContentItem
          key={item.id}
          item={item}
          isExpanded={expandedId === item.id}
          onToggleExpand={() => onToggleExpand(item.id)}
          loadingDetail={loadingDetail}
          detail={detailCache[item.id]}
          isGenerating={generatingContentId === item.id}
          isGenerationDisabled={generatingContentId !== null}
          onRegenerate={(e) => onRegenerate(item.id, e)}
        />
      ))}
    </>
  );
}

interface PlayerContentSectionProps {
  items: PlayerContentItem[];
  detailCache: Record<number, ContentDetail>;
  loadingDetail: number | null;
  onToggleExpand: (id: number) => void;
  expandedId: number | null;
}

function PlayerContentSection({
  items,
  detailCache,
  loadingDetail,
  onToggleExpand,
  expandedId,
}: PlayerContentSectionProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  if (items.length === 0) return null;

  const playerIds = [...new Set(items.map((i) => i.playerId))];

  return (
    <div className="border-t border-border mt-4 pt-4">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setIsOpen(!isOpen)}
        className="h-auto w-full justify-start gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        Player Data ({items.length} item{items.length !== 1 ? "s" : ""} across {playerIds.length}{" "}
        player{playerIds.length !== 1 ? "s" : ""})
      </Button>
      {isOpen && (
        <div className="mt-2 space-y-2">
          {items.map((item) => (
            <div key={item.id} className="bg-card rounded-lg border border-border">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onToggleExpand(item.id)}
                className="h-auto w-full justify-start gap-3 p-3 text-left font-normal hover:bg-accent"
              >
                {expandedId === item.id ? (
                  <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{item.contentType}</span>
                    <span className="text-xs bg-violet-600/30 text-violet-300 px-2 py-0.5 rounded">
                      P{item.playerId}
                    </span>
                    {item.key && (
                      <span className="text-xs bg-blue-600/30 text-blue-300 px-2 py-0.5 rounded">
                        {item.key}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{item.preview}</p>
                </div>
              </Button>
              {expandedId === item.id && (
                <div className="border-t border-border p-3">
                  {loadingDetail === item.id ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Loading...</span>
                    </div>
                  ) : detailCache[item.id] ? (
                    <pre className="text-xs text-foreground overflow-x-auto whitespace-pre-wrap bg-background rounded p-3 max-h-96 overflow-y-auto">
                      {JSON.stringify(detailCache[item.id].content, null, 2)}
                    </pre>
                  ) : (
                    <p className="text-sm text-muted-foreground">Failed to load details</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Content viewer for game data.
 * Shows a list of content items with expandable JSON details.
 */
export function ContentViewer({ sessionId, onPlaytestDate }: ContentViewerProps) {
  const [items, setItems] = React.useState<ContentItem[]>([]);
  const [playerContentItems, setPlayerContentItems] = React.useState<PlayerContentItem[]>([]);
  const [gameSlug, setGameSlug] = React.useState<string | null>(null);
  const [playStyle, setPlayStyle] = React.useState<"standard" | "daily" | null>(null);
  const [contentTypes, setContentTypes] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [detailCache, setDetailCache] = React.useState<Record<number, ContentDetail>>({});
  const [loadingDetail, setLoadingDetail] = React.useState<number | null>(null);
  const [generatingContentId, setGeneratingContentId] = React.useState<number | null>(null);
  const [generateCount, setGenerateCount] = React.useState<number>(1);
  const [selectedContentId, setSelectedContentId] = React.useState<number | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<string>(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [isWeekReviewOpen, setIsWeekReviewOpen] = React.useState(false);
  const [isDemonstrationsOpen, setIsDemonstrationsOpen] = React.useState(false);
  const [demonstrationsCount, setDemonstrationsCount] = React.useState<number>(0);

  const isDailyGame = React.useMemo(() => {
    return playStyle === "daily";
  }, [playStyle]);

  // Get the primary content type for daily games (used for bulk generation)
  // Prefer contentTypes from manifest, fall back to first item's type
  const primaryContentType = React.useMemo(() => {
    if (!isDailyGame) return null;
    if (contentTypes.length > 0) return contentTypes[0];
    if (items.length > 0) return items[0].contentType;
    return null;
  }, [isDailyGame, contentTypes, items]);

  // Get content for selected date (daily games only)
  const selectedDateContent = React.useMemo(() => {
    if (!isDailyGame) {
      return null;
    }
    return items.find((item) => item.key === selectedDate) || null;
  }, [isDailyGame, items, selectedDate]);

  const loadContent = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await orpcClient.loom.listContent({ sessionId });
      setGameSlug(result.gameSlug);
      setPlayStyle(result.playStyle);
      setContentTypes(result.contentTypes);
      // Sort items by createdAt descending (newest first) so latest is first
      const sortedItems = [...result.items].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );
      setItems(sortedItems);
      setPlayerContentItems(result.playerContent);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load content");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  React.useEffect(() => {
    loadContent();
  }, [loadContent]);

  // Load demonstrations count for daily games
  const loadDemonstrationsCount = React.useCallback(async () => {
    if (!primaryContentType) {
      setDemonstrationsCount(0);
      return;
    }
    try {
      const result = await orpcClient.loom.getDemonstrations({
        sessionId,
        contentType: primaryContentType,
      });
      setDemonstrationsCount(result.demonstrations.length);
    } catch (err) {
      console.error("Failed to load demonstrations count:", err);
      setDemonstrationsCount(0);
    }
  }, [sessionId, primaryContentType]);

  React.useEffect(() => {
    if (isDailyGame && primaryContentType) {
      loadDemonstrationsCount();
    }
  }, [isDailyGame, primaryContentType, loadDemonstrationsCount]);

  // Auto-load detail for selected date content in daily games
  React.useEffect(() => {
    if (isDailyGame && selectedDateContent && !detailCache[selectedDateContent.id]) {
      const loadDetail = async () => {
        try {
          setLoadingDetail(selectedDateContent.id);
          const detail = await orpcClient.loom.getContent({ contentId: selectedDateContent.id });
          setDetailCache((prev) => ({ ...prev, [selectedDateContent.id]: detail }));
        } catch (err) {
          console.error("Failed to load content detail:", err);
        } finally {
          setLoadingDetail(null);
        }
      };
      loadDetail();
    }
  }, [isDailyGame, selectedDateContent, detailCache]);

  const toggleExpand = async (id: number) => {
    if (expandedId === id) {
      setExpandedId(null);
      setSelectedContentId(null);
      return;
    }

    setExpandedId(id);
    setSelectedContentId(id);

    // Load detail if not cached
    if (!detailCache[id]) {
      try {
        setLoadingDetail(id);
        const detail = await orpcClient.loom.getContent({ contentId: id });
        setDetailCache((prev) => ({ ...prev, [id]: detail }));
      } catch (err) {
        console.error("Failed to load content detail:", err);
      } finally {
        setLoadingDetail(null);
      }
    }
  };

  const generateNextContent = async (targetDate?: string, specificContentId?: number) => {
    // For daily games with a target date, find content with that date or the latest content
    let contentIdToUse: number | null = null;

    // If a specific content ID is provided (for regeneration), use it
    if (specificContentId) {
      contentIdToUse = specificContentId;
    } else if (isDailyGame && targetDate) {
      // Try to find content with the target date
      const contentForDate = items.find((item) => item.key === targetDate);
      if (contentForDate) {
        // Content already exists for this date
        return;
      }

      // Find the content item closest to (but before or equal to) the target date
      // Sort items by date key descending and find the first one <= targetDate
      const targetDateObj = new Date(targetDate);
      const contentBeforeTarget = items
        .filter((item) => {
          if (!item.key || !/^\d{4}-\d{2}-\d{2}$/.test(item.key)) return false;
          const itemDate = new Date(item.key);
          return itemDate <= targetDateObj;
        })
        .sort((a, b) => {
          // Sort by date descending (most recent first)
          const dateA = new Date(a.key!).getTime();
          const dateB = new Date(b.key!).getTime();
          return dateB - dateA;
        })[0];

      // Use the content before target date, or fall back to latest content
      contentIdToUse = contentBeforeTarget?.id || (items.length > 0 ? items[0].id : null);
    } else {
      // Use selected content if available, otherwise use the latest content item
      contentIdToUse = selectedContentId || (items.length > 0 ? items[0].id : null);
    }

    if (!contentIdToUse) {
      return;
    }

    try {
      setGeneratingContentId(contentIdToUse);
      const result = await orpcClient.loom.generateNextContent({
        sessionId,
        contentId: contentIdToUse,
        count: specificContentId ? 1 : generateCount, // Regenerate uses count=1
        targetDate: isDailyGame && targetDate ? targetDate : undefined,
      });
      // Refresh the content list
      await loadContent();

      // For daily games with target date, check if any generated content matches the selected date
      if (isDailyGame && targetDate) {
        const generatedForDate = result.items.find((item) => item.key === targetDate);
        if (generatedForDate) {
          // Automatically expand the newly generated content
          setSelectedContentId(generatedForDate.id);
          setExpandedId(generatedForDate.id);
          // Load detail
          try {
            setLoadingDetail(generatedForDate.id);
            const detail = await orpcClient.loom.getContent({ contentId: generatedForDate.id });
            setDetailCache((prev) => ({ ...prev, [generatedForDate.id]: detail }));
          } catch (err) {
            console.error("Failed to load content detail:", err);
          } finally {
            setLoadingDetail(null);
          }
        }
      } else if (specificContentId && result.items.length > 0) {
        // For regeneration, refresh the detail cache for the regenerated item
        const regeneratedItem = result.items[0];
        try {
          setLoadingDetail(regeneratedItem.id);
          const detail = await orpcClient.loom.getContent({ contentId: regeneratedItem.id });
          setDetailCache((prev) => ({ ...prev, [regeneratedItem.id]: detail }));
          // Expand the regenerated item
          setSelectedContentId(regeneratedItem.id);
          setExpandedId(regeneratedItem.id);
        } catch (err) {
          console.error("Failed to load regenerated content detail:", err);
        } finally {
          setLoadingDetail(null);
        }
      }
    } catch (err) {
      console.error("Failed to generate next content:", err);
      setError(err instanceof Error ? err.message : "Failed to generate content");
    } finally {
      setGeneratingContentId(null);
    }
  };

  const handleRegenerate = async (contentId: number, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent expanding/collapsing the row
    await generateNextContent(undefined, contentId);
  };

  // Get dates that have content for the calendar
  const datesWithContent = React.useMemo(() => {
    return new Set(
      items
        .filter((item) => item.key && /^\d{4}-\d{2}-\d{2}$/.test(item.key))
        .map((item) => item.key!),
    );
  }, [items]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="text-center">
          <p className="text-red-400 mb-2">Error loading content</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!gameSlug) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="text-center">
          <Database className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-lg font-medium text-foreground mb-2">No game yet</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Create a game first, then you can view and manage its content here.
          </p>
        </div>
      </div>
    );
  }

  // For non-daily games with no content, show a helpful message
  // Daily games show the calendar even with no content, so users can generate content for any date
  if (items.length === 0 && !isDailyGame) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="text-center">
          <Database className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-lg font-medium text-foreground mb-2">No content</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            This game doesn't have any dynamic content yet. Ask the agent to seed some content like
            "add 10 trivia questions" or "create a daily puzzle".
          </p>
        </div>
      </div>
    );
  }

  // Daily games use a side-by-side layout on desktop
  if (isDailyGame) {
    return (
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="shrink-0 p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground mb-1">Game Content</h2>
          <p className="text-sm text-muted-foreground">
            {gameSlug}
            {items.length > 0 && ` • ${items.length} item${items.length !== 1 ? "s" : ""}`}
          </p>
        </div>

        {/* Side-by-side layout: Calendar on left, Content editor on right */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Calendar sidebar */}
          <div className="shrink-0 p-4 border-b lg:border-b-0 lg:border-r border-border lg:w-72 space-y-3">
            <DailyCalendar
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              datesWithContent={datesWithContent}
            />
            {/* Bulk generation button */}
            {primaryContentType && (
              <Button
                onClick={() => setIsWeekReviewOpen(true)}
                variant="secondary"
                size="sm"
                className="w-full"
              >
                <Calendar className="w-4 h-4" />
                Prepare Next 7 Days
              </Button>
            )}
            {/* Curate examples button */}
            {primaryContentType && (
              <Button
                onClick={() => setIsDemonstrationsOpen(true)}
                variant="secondary"
                size="sm"
                className="w-full"
              >
                <BookOpen className="w-4 h-4" />
                Curate Examples ({demonstrationsCount})
              </Button>
            )}
          </div>

          {/* Content display */}
          <div className="flex-1 overflow-y-auto p-4">
            <DailyGameContentDisplay
              selectedDateContent={selectedDateContent}
              selectedDate={selectedDate}
              loadingDetail={loadingDetail}
              detailCache={detailCache}
              sessionId={sessionId}
              contentType={primaryContentType || ""}
              onContentCreated={loadContent}
              onContentUpdate={(contentId, updatedContent) => {
                setDetailCache((prev) => ({
                  ...prev,
                  [contentId]: {
                    ...prev[contentId],
                    content: updatedContent,
                  },
                }));
                loadContent();
              }}
              onPlaytestDate={onPlaytestDate}
            />
            <PlayerContentSection
              items={playerContentItems}
              detailCache={detailCache}
              loadingDetail={loadingDetail}
              onToggleExpand={toggleExpand}
              expandedId={expandedId}
            />
          </div>
        </div>

        {/* Week review modal */}
        {primaryContentType && (
          <WeekContentReviewModal
            isOpen={isWeekReviewOpen}
            onClose={() => setIsWeekReviewOpen(false)}
            sessionId={sessionId}
            startDate={selectedDate}
            contentType={primaryContentType}
            onAccept={() => {
              loadContent();
              setIsWeekReviewOpen(false);
            }}
          />
        )}

        {/* Demonstrations modal */}
        {primaryContentType && (
          <DemonstrationsModal
            isOpen={isDemonstrationsOpen}
            onClose={() => setIsDemonstrationsOpen(false)}
            sessionId={sessionId}
            contentType={primaryContentType}
            onUpdate={() => {
              loadDemonstrationsCount();
            }}
          />
        )}
      </div>
    );
  }

  // Standard games use the original vertical layout
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="shrink-0 p-4 border-b border-border">
        <div className="flex items-center justify-between gap-4 mb-2">
          <h2 className="text-lg font-semibold text-foreground">Game Content</h2>
          <div className="flex items-center gap-2">
            <Select
              value={generateCount.toString()}
              onValueChange={(value) => setGenerateCount(Number.parseInt(value, 10))}
              disabled={generatingContentId !== null || items.length === 0}
            >
              <SelectTrigger className="w-20 bg-muted border-border hover:bg-accent" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover">
                <SelectItem value="1" className="hover:bg-accent">
                  1
                </SelectItem>
                <SelectItem value="2" className="hover:bg-accent">
                  2
                </SelectItem>
                <SelectItem value="3" className="hover:bg-accent">
                  3
                </SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => generateNextContent()}
              disabled={generatingContentId !== null || items.length === 0}
              variant="secondary"
              size="sm"
            >
              {generatingContentId ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {generatingContentId ? "Generating..." : "Generate Next"}
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {gameSlug}
          {items.length > 0 && ` • ${items.length} item${items.length !== 1 ? "s" : ""}`}
        </p>
      </div>

      {/* Content display */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        <StandardGameContentList
          items={items}
          expandedId={expandedId}
          loadingDetail={loadingDetail}
          detailCache={detailCache}
          generatingContentId={generatingContentId}
          onToggleExpand={toggleExpand}
          onRegenerate={handleRegenerate}
        />
        <PlayerContentSection
          items={playerContentItems}
          detailCache={detailCache}
          loadingDetail={loadingDetail}
          onToggleExpand={toggleExpand}
          expandedId={expandedId}
        />
      </div>
    </div>
  );
}
