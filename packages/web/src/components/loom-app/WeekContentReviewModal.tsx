import { Calendar, Check, ChevronLeft, ChevronRight, Loader2, Sparkles, X } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { orpcClient } from "@/lib/api";
import { type JsonSchema, SchemaBasedEditor } from "./SchemaBasedEditor";
import type { LoomSessionId } from "./studio/types";

interface WeekContentItem {
  date: string;
  content: unknown;
  isExisting: boolean;
  existingId?: number;
}

interface WeekContentReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: LoomSessionId;
  startDate: string;
  contentType: string;
  onAccept: () => void;
}

function formatDate(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function WeekContentReviewModal({
  isOpen,
  onClose,
  sessionId,
  startDate,
  contentType,
  onAccept,
}: WeekContentReviewModalProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [items, setItems] = React.useState<WeekContentItem[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [schema, setSchema] = React.useState<JsonSchema | null>(null);

  // Load the week content when modal opens
  React.useEffect(() => {
    if (!isOpen) return;

    const loadContent = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Load schema and content in parallel
        const [contentResult, schemaResult] = await Promise.all([
          orpcClient.loom.previewContent({
            sessionId,
            startDate,
            contentType,
            count: 7,
          }),
          orpcClient.loom.getContentSchema({
            sessionId,
            contentType,
          }),
        ]);
        // Cast to ensure content is not optional (the API always returns it)
        setItems(contentResult.items as WeekContentItem[]);
        setSelectedIndex(0);
        if (schemaResult.jsonSchema) {
          setSchema(schemaResult.jsonSchema as JsonSchema);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load content");
      } finally {
        setIsLoading(false);
      }
    };

    loadContent();
  }, [isOpen, sessionId, startDate, contentType]);

  const handleContentChange = (index: number, newContent: unknown) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, content: newContent } : item)),
    );
  };

  const handleAccept = async () => {
    setIsSaving(true);
    setError(null);
    try {
      // Upsert all items using the bulk API
      await orpcClient.loom.bulkUpsertContent({
        sessionId,
        items: items.map((item) => ({
          contentType,
          key: item.date,
          content: item.content,
        })),
      });
      onAccept();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save content");
    } finally {
      setIsSaving(false);
    }
  };

  const selectedItem = items[selectedIndex];
  const newItemsCount = items.filter((i) => !i.isExisting).length;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col bg-background border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Review Week Content
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {isLoading
              ? "Loading content..."
              : newItemsCount > 0
                ? `${newItemsCount} new puzzle${newItemsCount !== 1 ? "s" : ""} generated. Review and edit before saving.`
                : "All 7 days already have content. Review below."}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="bg-red-900/30 border border-red-700 rounded p-3 text-red-300 text-sm">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center py-12">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span>Generating missing puzzles...</span>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex gap-4">
            {/* Day selector - left sidebar */}
            <div className="w-36 shrink-0 space-y-1 border-r border-border">
              {items.map((item, index) => (
                <Button
                  key={item.date}
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedIndex(index)}
                  className={`h-auto w-full flex-col items-start justify-start px-3 py-2 rounded text-left text-sm transition-colors ${
                    index === selectedIndex
                      ? "bg-blue-600 text-foreground"
                      : "text-foreground hover:bg-accent"
                  }`}
                >
                  <div className="font-medium">{formatDate(item.date)}</div>
                  <div
                    className={`text-xs ${index === selectedIndex ? "text-blue-200" : "text-muted-foreground"}`}
                  >
                    {item.isExisting ? (
                      <span className="flex items-center gap-1">
                        <Check className="w-3 h-3" /> Existing
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> New
                      </span>
                    )}
                  </div>
                </Button>
              ))}
            </div>

            {/* Content editor - main area */}
            <div className="flex-1 min-h-0 overflow-y-auto bg-card rounded-lg p-6">
              {selectedItem && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-foreground">
                      {formatDate(selectedItem.date)}
                    </h3>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedIndex(Math.max(0, selectedIndex - 1))}
                        disabled={selectedIndex === 0}
                        className="text-muted-foreground"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        {selectedIndex + 1} / {items.length}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSelectedIndex(Math.min(items.length - 1, selectedIndex + 1))
                        }
                        disabled={selectedIndex === items.length - 1}
                        className="text-muted-foreground"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {schema ? (
                    <SchemaBasedEditor
                      schema={schema}
                      value={selectedItem.content}
                      onChange={(content) => handleContentChange(selectedIndex, content)}
                    />
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      No schema available for editing
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="border-t border-border pt-4">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleAccept} disabled={isLoading || isSaving || items.length === 0}>
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              <>
                <Check className="w-4 h-4 mr-2" />
                Accept All
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
