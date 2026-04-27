import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  description?: string;
}

export function createEmptyValueFromSchema(schema: JsonSchema): unknown {
  if (!schema.type) return null;

  switch (schema.type) {
    case "string":
      return "";
    case "number":
    case "integer":
      return 0;
    case "boolean":
      return false;
    case "array":
      return [];
    case "object":
      if (schema.properties) {
        const obj: Record<string, unknown> = {};
        for (const [key, propSchema] of Object.entries(schema.properties)) {
          obj[key] = createEmptyValueFromSchema(propSchema);
        }
        return obj;
      }
      return {};
    default:
      return null;
  }
}

interface SchemaFieldProps {
  label: string;
  schema: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  path: string;
}

export function SchemaField({ label, schema, value, onChange, path }: SchemaFieldProps) {
  const inputId = React.useId();

  if (schema.type === "string") {
    const strValue = (value as string) ?? "";
    const isLongText = strValue.length > 50 || label.toLowerCase().includes("description");
    return (
      <div className="space-y-1">
        <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        {isLongText ? (
          <Textarea
            id={inputId}
            value={strValue}
            onChange={(e) => onChange(e.target.value)}
            className="bg-background border-border text-foreground text-sm min-h-[80px]"
            placeholder={schema.description}
          />
        ) : (
          <Input
            id={inputId}
            type="text"
            value={strValue}
            onChange={(e) => onChange(e.target.value)}
            className="bg-background border-border text-foreground text-sm"
            placeholder={schema.description}
          />
        )}
      </div>
    );
  }

  if (schema.type === "number" || schema.type === "integer") {
    return (
      <div className="space-y-1">
        <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        <Input
          id={inputId}
          type="number"
          value={value as number}
          onChange={(e) => onChange(Number(e.target.value))}
          className="bg-background border-border text-foreground text-sm"
          placeholder={schema.description}
        />
      </div>
    );
  }

  if (schema.type === "boolean") {
    return (
      <div className="flex items-center gap-2">
        <input
          id={inputId}
          type="checkbox"
          checked={value as boolean}
          onChange={(e) => onChange(e.target.checked)}
          className="rounded border-border"
        />
        <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
      </div>
    );
  }

  if (schema.type === "array" && schema.items) {
    const arrayValue = (value as unknown[]) ?? [];
    const itemSchema = schema.items;

    const handleAddItem = () => {
      const newItem = createEmptyValueFromSchema(itemSchema);
      onChange([...arrayValue, newItem]);
    };

    const handleRemoveItem = (index: number) => {
      onChange(arrayValue.filter((_, i) => i !== index));
    };

    const handleItemChange = (index: number, newValue: unknown) => {
      const newArray = [...arrayValue];
      newArray[index] = newValue;
      onChange(newArray);
    };

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          <Button type="button" variant="outline" size="sm" onClick={handleAddItem}>
            Add Item
          </Button>
        </div>
        <div className="space-y-2">
          {arrayValue.map((item, index) => (
            <div key={`${path}-${index}`} className="flex items-start gap-2">
              <div className="flex-1">
                <SchemaField
                  label={`Item ${index + 1}`}
                  schema={itemSchema}
                  value={item}
                  onChange={(newValue) => handleItemChange(index, newValue)}
                  path={`${path}[${index}]`}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveItem(index)}
                className="h-8 w-8 p-0 text-muted-foreground hover:text-red-400 mt-5"
              >
                ×
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (schema.type === "object" && schema.properties) {
    const objValue = (value as Record<string, unknown>) ?? {};

    const handleFieldChange = (key: string, newValue: unknown) => {
      onChange({ ...objValue, [key]: newValue });
    };

    return (
      <div className="space-y-3 bg-background/50 rounded p-3 border border-border">
        {label && <div className="text-xs font-medium text-muted-foreground">{label}</div>}
        <div className="space-y-3">
          {Object.entries(schema.properties).map(([key, propSchema]) => (
            <SchemaField
              key={key}
              label={key}
              schema={propSchema}
              value={objValue[key]}
              onChange={(newValue) => handleFieldChange(key, newValue)}
              path={`${path}.${key}`}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="text-xs text-muted-foreground">
      Unknown schema type: {schema.type ?? "undefined"}
    </div>
  );
}

interface SchemaBasedEditorProps {
  schema: JsonSchema;
  value: unknown;
  onChange: (value: unknown) => void;
}

export function SchemaBasedEditor({ schema, value, onChange }: SchemaBasedEditorProps) {
  return <SchemaField label="" schema={schema} value={value} onChange={onChange} path="root" />;
}
