import { Loader2, Play, Sparkles } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { orpcClient } from "@/lib/api";
import type { LoomSessionId } from "./studio/types";

interface PuzzleContentEditorProps {
  contentId: number;
  date: string;
  content: unknown;
  sessionId: LoomSessionId;
  onContentUpdate?: (updatedContent: unknown) => void;
  /** Callback to playtest the game with this date's content */
  onPlaytestDate?: (date: string) => void;
}

function formatDate(dateString: string): string {
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function EditableField({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string | number;
  onChange: (value: string | number) => void;
  multiline?: boolean;
}) {
  const inputId = React.useId();
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const stringValue = e.target.value;
    // Try to preserve the original type if it was a number
    const originalIsNumber = typeof value === "number";
    if (originalIsNumber && stringValue !== "" && !Number.isNaN(Number.parseFloat(stringValue))) {
      onChange(Number.parseFloat(stringValue));
    } else {
      onChange(stringValue);
    }
  };

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {multiline ? (
        <Textarea
          id={inputId}
          value={String(value)}
          onChange={handleChange}
          className="bg-background border-border text-foreground text-sm min-h-[80px]"
        />
      ) : (
        <Input
          id={inputId}
          type="text"
          value={String(value)}
          onChange={handleChange}
          className="bg-background border-border text-foreground text-sm"
        />
      )}
    </div>
  );
}

function EditableArrayField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: unknown[];
  onChange: (value: unknown[]) => void;
}) {
  const handleItemChange = (index: number, newValue: unknown) => {
    const newArray = [...value];
    newArray[index] = newValue;
    onChange(newArray);
  };

  const handleRemoveItem = (index: number) => {
    const newArray = value.filter((_, i) => i !== index);
    onChange(newArray);
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="space-y-2">
        {value.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <div className="flex-1">
              {typeof item === "object" && item !== null ? (
                <EditableObjectField
                  label={`Item ${index + 1}`}
                  value={item as Record<string, unknown>}
                  onChange={(newValue) => handleItemChange(index, newValue)}
                />
              ) : (
                <EditableField
                  label={`Item ${index + 1}`}
                  value={item as string | number}
                  onChange={(newValue) => handleItemChange(index, newValue)}
                />
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleRemoveItem(index)}
              className="h-8 w-8 p-0 text-muted-foreground hover:text-red-400"
            >
              ×
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditableObjectField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
}) {
  const handleFieldChange = (key: string, newValue: unknown) => {
    onChange({ ...value, [key]: newValue });
  };

  return (
    <div className="space-y-3 bg-background/50 rounded p-3 border border-border">
      {label && <div className="text-xs font-medium text-muted-foreground">{label}</div>}
      <div className="space-y-3">
        {Object.entries(value).map(([key, val]) => {
          if (Array.isArray(val)) {
            return (
              <EditableArrayField
                key={key}
                label={key}
                value={val}
                onChange={(newValue) => handleFieldChange(key, newValue)}
              />
            );
          } else if (typeof val === "object" && val !== null) {
            return (
              <EditableObjectField
                key={key}
                label={key}
                value={val as Record<string, unknown>}
                onChange={(newValue) => handleFieldChange(key, newValue)}
              />
            );
          } else {
            return (
              <EditableField
                key={key}
                label={key}
                value={val as string | number}
                onChange={(newValue) => handleFieldChange(key, newValue)}
                multiline={typeof val === "string" && val.length > 50}
              />
            );
          }
        })}
      </div>
    </div>
  );
}

export function PuzzleContentEditor({
  contentId,
  date,
  content,
  sessionId,
  onContentUpdate,
  onPlaytestDate,
}: PuzzleContentEditorProps) {
  const [editedContent, setEditedContent] = React.useState<unknown>(content);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isRegenerating, setIsRegenerating] = React.useState(false);
  const [hasChanges, setHasChanges] = React.useState(false);

  React.useEffect(() => {
    setEditedContent(content);
    setHasChanges(false);
  }, [content]);

  const handleContentChange = (newContent: unknown) => {
    setEditedContent(newContent);
    setHasChanges(JSON.stringify(newContent) !== JSON.stringify(content));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const result = await orpcClient.loom.updateContent({
        contentId,
        content: editedContent,
      });
      // Update local state with the saved content
      setEditedContent(result.content);
      setHasChanges(false);
      // Update the content prop comparison to use the new content
      // This prevents hasChanges from being set incorrectly
      const newContent = result.content;
      // Notify parent with the updated content
      onContentUpdate?.(newContent);
    } catch (err) {
      console.error("Failed to update content:", err);
      // TODO: Show error toast/notification to user
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerate = async () => {
    try {
      setIsRegenerating(true);
      // Generate new content based on the current content (overwrites current row)
      const result = await orpcClient.loom.generateNextContent({
        sessionId,
        contentId,
        count: 1,
      });

      if (result.items.length > 0) {
        const updatedItem = result.items[0];
        // Update local state with the regenerated content
        setEditedContent(updatedItem.content);
        setHasChanges(false);
        // Notify parent with the updated content
        onContentUpdate?.(updatedItem.content);
      }
    } catch (err) {
      console.error("Failed to regenerate content:", err);
      // TODO: Show error toast/notification to user
    } finally {
      setIsRegenerating(false);
    }
  };

  if (typeof content !== "object" || content === null || Array.isArray(content)) {
    // Handle primitive or array content
    return (
      <div className="bg-card rounded-lg border border-border">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-lg font-semibold text-foreground">{formatDate(date)}</h3>
          <div className="flex items-center gap-2 flex-wrap">
            {onPlaytestDate && (
              <Button onClick={() => onPlaytestDate(date)} variant="secondary" size="sm">
                <Play className="w-4 h-4" />
                Playtest
              </Button>
            )}
            <Button
              onClick={handleRegenerate}
              disabled={isRegenerating || isSaving}
              variant="secondary"
              size="sm"
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {isRegenerating ? "Regenerating..." : "Regenerate"}
            </Button>
          </div>
        </div>
        <div className="p-4">
          {Array.isArray(editedContent) ? (
            <EditableArrayField
              label="Content"
              value={editedContent as unknown[]}
              onChange={handleContentChange}
            />
          ) : (
            <EditableField
              label="Content"
              value={String(editedContent)}
              onChange={(val) => handleContentChange(val)}
              multiline
            />
          )}
          {hasChanges && (
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg border border-border">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h3 className="text-lg font-semibold text-foreground">{formatDate(date)}</h3>
        <div className="flex items-center gap-2 flex-wrap">
          {onPlaytestDate && (
            <Button onClick={() => onPlaytestDate(date)} variant="secondary" size="sm">
              <Play className="w-4 h-4" />
              Playtest
            </Button>
          )}
          <Button
            onClick={handleRegenerate}
            disabled={isRegenerating || isSaving}
            variant="secondary"
            size="sm"
          >
            {isRegenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isRegenerating ? "Regenerating..." : "Regenerate"}
          </Button>
        </div>
      </div>
      <div className="p-4 space-y-4">
        <EditableObjectField
          label=""
          value={(editedContent as Record<string, unknown>) || {}}
          onChange={handleContentChange}
        />
        {hasChanges && (
          <div className="flex justify-end pt-2 border-t border-border">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
