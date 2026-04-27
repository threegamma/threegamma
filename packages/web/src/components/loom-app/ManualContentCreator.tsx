import { Loader2, Sparkles } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { orpcClient } from "@/lib/api";
import {
  createEmptyValueFromSchema,
  type JsonSchema,
  SchemaBasedEditor,
} from "./SchemaBasedEditor";

interface ManualContentCreatorProps {
  sessionId: string;
  contentType: string;
  targetDate: string;
  onContentCreated: () => void;
}

export function ManualContentCreator({
  sessionId,
  contentType,
  targetDate,
  onContentCreated,
}: ManualContentCreatorProps) {
  const [schema, setSchema] = React.useState<JsonSchema | null>(null);
  const [description, setDescription] = React.useState<string | null>(null);
  const [content, setContent] = React.useState<unknown>(null);
  const [isLoadingSchema, setIsLoadingSchema] = React.useState(true);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function loadSchema() {
      try {
        setIsLoadingSchema(true);
        setError(null);
        const result = await orpcClient.loom.getContentSchema({
          sessionId,
          contentType,
        });
        if (result.jsonSchema) {
          setSchema(result.jsonSchema as JsonSchema);
          setDescription(result.description);
          setContent(createEmptyValueFromSchema(result.jsonSchema as JsonSchema));
        } else {
          setError("No schema available for this content type");
        }
      } catch (err) {
        console.error("Failed to load content schema:", err);
        setError("Failed to load content schema");
      } finally {
        setIsLoadingSchema(false);
      }
    }
    loadSchema();
  }, [sessionId, contentType]);

  const handleAIGenerate = async () => {
    try {
      setIsGenerating(true);
      setError(null);
      const result = await orpcClient.loom.previewContent({
        sessionId,
        startDate: targetDate,
        contentType,
        count: 1,
      });
      if (result.items.length > 0 && result.items[0].content) {
        setContent(result.items[0].content);
      }
    } catch (err) {
      console.error("Failed to generate content:", err);
      setError("Failed to generate content");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setError(null);
      await orpcClient.loom.bulkUpsertContent({
        sessionId,
        items: [
          {
            contentType,
            key: targetDate,
            content,
          },
        ],
      });
      onContentCreated();
    } catch (err) {
      console.error("Failed to save content:", err);
      setError("Failed to save content");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingSchema) {
    return (
      <div className="bg-card rounded-lg border border-border p-6 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground mt-2">Loading content schema...</p>
      </div>
    );
  }

  if (!schema) {
    return (
      <div className="bg-card rounded-lg border border-border p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {error || "No content schema found for this game"}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg border border-border">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Create Content</h3>
          {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
        </div>
        <Button
          onClick={handleAIGenerate}
          disabled={isGenerating || isSaving}
          variant="secondary"
          size="sm"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          {isGenerating ? "Generating..." : "AI Generate"}
        </Button>
      </div>
      <div className="p-4 space-y-4">
        {error && <div className="text-sm text-red-500 bg-red-500/10 rounded p-2">{error}</div>}
        <SchemaBasedEditor schema={schema} value={content} onChange={setContent} />
        <div className="flex justify-end pt-2 border-t border-border">
          <Button onClick={handleSave} disabled={isSaving || isGenerating}>
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              "Save Content"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
