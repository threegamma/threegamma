import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface EditableFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}

export function EditableField({ label, value, onChange, multiline }: EditableFieldProps) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {multiline ? (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2 py-1 text-sm bg-muted border border-border rounded text-foreground resize-none"
          rows={3}
        />
      ) : (
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2 py-1 text-sm bg-muted border border-border rounded text-foreground"
        />
      )}
    </div>
  );
}

interface ContentEditorProps {
  content: unknown;
  onChange: (content: unknown) => void;
}

export function ContentEditor({ content, onChange }: ContentEditorProps) {
  if (typeof content !== "object" || content === null) {
    return (
      <EditableField
        label="Value"
        value={String(content)}
        onChange={(val) => onChange(val)}
        multiline
      />
    );
  }

  const obj = content as Record<string, unknown>;

  const handleFieldChange = (key: string, value: unknown) => {
    onChange({ ...obj, [key]: value });
  };

  return (
    <div className="space-y-4">
      {Object.entries(obj).map(([key, value]) => {
        if (typeof value === "string") {
          const isLong = value.length > 50;
          return (
            <EditableField
              key={key}
              label={key}
              value={value}
              onChange={(val) => handleFieldChange(key, val)}
              multiline={isLong}
            />
          );
        }
        if (typeof value === "number") {
          return (
            <EditableField
              key={key}
              label={key}
              value={String(value)}
              onChange={(val) => handleFieldChange(key, Number(val) || 0)}
            />
          );
        }
        if (Array.isArray(value)) {
          return (
            <div key={key} className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">{key}</Label>
              <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                {value.length} items (arrays not editable here)
              </div>
            </div>
          );
        }
        if (typeof value === "object" && value !== null) {
          return (
            <div key={key} className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">{key}</Label>
              <div className="pl-3 border-l border-border">
                <ContentEditor
                  content={value}
                  onChange={(newVal) => handleFieldChange(key, newVal)}
                />
              </div>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
