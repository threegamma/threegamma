import { BookOpen, Loader2, Plus, Trash2, X } from "lucide-react";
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
import {
  createEmptyValueFromSchema,
  type JsonSchema,
  SchemaBasedEditor,
} from "./SchemaBasedEditor";
import type { LoomSessionId } from "./studio/types";

interface DemonstrationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: LoomSessionId;
  contentType: string;
  onUpdate: () => void;
}

interface DemonstrationWithId {
  id: string;
  content: unknown;
}

interface DemonstrationItemProps {
  index: number;
  content: unknown;
  schema: JsonSchema | null;
  onChange: (content: unknown) => void;
  onDelete: () => void;
  isSelected: boolean;
  onSelect: () => void;
}

function DemonstrationItem({
  index,
  content,
  schema,
  onChange,
  onDelete,
  isSelected,
  onSelect,
}: DemonstrationItemProps) {
  const preview = React.useMemo(() => {
    if (typeof content !== "object" || content === null) {
      return String(content).slice(0, 50);
    }
    const obj = content as Record<string, unknown>;
    const firstValue = Object.values(obj)[0];
    if (typeof firstValue === "string") {
      return firstValue.slice(0, 50) + (firstValue.length > 50 ? "..." : "");
    }
    return `${JSON.stringify(content).slice(0, 50)}...`;
  }, [content]);

  return (
    <div
      className={`rounded border ${isSelected ? "border-blue-500 bg-card" : "border-border bg-card/50"}`}
    >
      <div className="flex items-center gap-2 p-2">
        <Button
          type="button"
          onClick={onSelect}
          variant="ghost"
          className="h-auto flex-1 justify-start p-0 text-left hover:bg-transparent"
        >
          <span className="text-xs text-muted-foreground font-mono w-6">#{index + 1}</span>
          <span className="flex-1 text-sm text-foreground truncate">{preview}</span>
        </Button>
        <Button
          type="button"
          onClick={onDelete}
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-red-400"
        >
          <Trash2 className="w-4 h-4" />
          <span className="sr-only">Delete example</span>
        </Button>
      </div>

      {isSelected && (
        <div className="p-3 border-t border-border">
          {schema ? (
            <SchemaBasedEditor schema={schema} value={content} onChange={onChange} />
          ) : (
            <div className="text-xs text-muted-foreground">No schema available for editing</div>
          )}
        </div>
      )}
    </div>
  );
}

export function DemonstrationsModal({
  isOpen,
  onClose,
  sessionId,
  contentType,
  onUpdate,
}: DemonstrationsModalProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [demonstrations, setDemonstrations] = React.useState<DemonstrationWithId[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [schema, setSchema] = React.useState<JsonSchema | null>(null);

  // Load demonstrations and schema when modal opens
  React.useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Load demonstrations and assign stable IDs
        const result = await orpcClient.loom.getDemonstrations({
          sessionId,
          contentType,
        });
        const withIds = result.demonstrations.map((content) => ({
          id: crypto.randomUUID(),
          content,
        }));
        setDemonstrations(withIds);
        setSelectedId(withIds.length > 0 ? withIds[0].id : null);

        // Load schema for the content type
        const schemaResult = await orpcClient.loom.getContentSchema({
          sessionId,
          contentType,
        });
        if (schemaResult.jsonSchema) {
          setSchema(schemaResult.jsonSchema as JsonSchema);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load demonstrations");
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [isOpen, sessionId, contentType]);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await orpcClient.loom.setDemonstrations({
        sessionId,
        contentType,
        demonstrations: demonstrations.map((d) => d.content),
      });
      onUpdate();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save demonstrations");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAdd = () => {
    // Create a new demonstration based on the schema with a stable ID
    const newDemo: DemonstrationWithId = {
      id: crypto.randomUUID(),
      content: schema ? createEmptyValueFromSchema(schema) : {},
    };
    setDemonstrations((prev) => [...prev, newDemo]);
    setSelectedId(newDemo.id);
  };

  const handleDelete = (id: string) => {
    setDemonstrations((prev) => {
      const filtered = prev.filter((d) => d.id !== id);
      // Update selection if needed
      if (selectedId === id) {
        const deletedIndex = prev.findIndex((d) => d.id === id);
        const newSelectedIndex = Math.max(0, deletedIndex - 1);
        setSelectedId(filtered.length > 0 ? (filtered[newSelectedIndex]?.id ?? null) : null);
      }
      return filtered;
    });
  };

  const handleChange = (id: string, content: unknown) => {
    setDemonstrations((prev) => prev.map((item) => (item.id === id ? { ...item, content } : item)));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col bg-background border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Curate Examples
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Add high-quality, diverse examples that will be used as references when generating new
            content. The AI will draw inspiration from these curated examples to maintain consistent
            quality.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="mx-4 mt-3 bg-red-900/30 border border-red-700 rounded p-3 text-red-300 text-sm">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center py-12">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span>Loading examples...</span>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden px-4 pt-3">
            {/* Add button */}
            <div className="shrink-0 flex justify-end">
              <Button onClick={handleAdd} variant="secondary" size="sm">
                <Plus className="w-4 h-4" />
                Add Example
              </Button>
            </div>

            {/* Demonstrations list */}
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
              {demonstrations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No examples yet</p>
                  <p className="text-xs mt-1">
                    Add curated examples to improve content generation quality
                  </p>
                </div>
              ) : (
                demonstrations.map((demo, index) => (
                  <DemonstrationItem
                    key={demo.id}
                    index={index}
                    content={demo.content}
                    schema={schema}
                    onChange={(content) => handleChange(demo.id, content)}
                    onDelete={() => handleDelete(demo.id)}
                    isSelected={selectedId === demo.id}
                    onSelect={() => setSelectedId(demo.id)}
                  />
                ))
              )}
            </div>
          </div>
        )}

        <DialogFooter className="border-t border-border pt-4">
          <div className="flex items-center gap-2 mr-auto text-xs text-muted-foreground">
            {demonstrations.length} example{demonstrations.length !== 1 ? "s" : ""}
          </div>
          <Button onClick={onClose} disabled={isSaving} variant="secondary" size="sm">
            <X className="w-4 h-4" />
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading || isSaving} size="sm">
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSaving ? "Saving..." : "Save Examples"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
