import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/lib/api";

interface GameContentTableProps {
  gameId: number;
  tableName: string;
  schema: {
    displayName?: string;
    columns: Array<{
      name: string;
      type: string;
      primaryKey?: boolean;
      required?: boolean;
      example?: unknown;
    }>;
  };
}

export function GameContentTable({ gameId, tableName, schema }: GameContentTableProps) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const [editRow, setEditRow] = useState<Record<string, unknown> | null>(null);
  const [deleteRowId, setDeleteRowId] = useState<number | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Filter out system-managed columns
  const systemManagedFields = ["createdAt", "updatedAt", "created_at", "updated_at"];
  const editableColumns = schema.columns.filter(
    (col) => !systemManagedFields.includes(col.name) && !col.primaryKey,
  );
  const displayColumns = schema.columns.filter((col) => !systemManagedFields.includes(col.name));

  const validateJSONBValue = (fieldName: string, value: unknown, example: unknown): string[] => {
    const errors: string[] = [];

    if (!example) {
      return errors;
    }

    if (Array.isArray(example)) {
      if (!Array.isArray(value)) {
        errors.push(`${fieldName} must be an array`);
        return errors;
      }

      if (example.length > 0 && typeof example[0] === "object" && example[0] !== null) {
        const requiredKeys = Object.keys(example[0]);
        const requiredTypes: Record<string, string> = {};
        for (const key of requiredKeys) {
          requiredTypes[key] = typeof example[0][key];
        }

        for (const [idx, item] of value.entries()) {
          if (typeof item !== "object" || item === null) {
            errors.push(`${fieldName}[${idx}] must be an object`);
            continue;
          }

          for (const key of requiredKeys) {
            if (!(key in item)) {
              errors.push(`${fieldName}[${idx}] missing required key: ${key}`);
            } else if (typeof (item as Record<string, unknown>)[key] !== requiredTypes[key]) {
              errors.push(
                `${fieldName}[${idx}].${key} should be ${requiredTypes[key]}, got ${typeof (item as Record<string, unknown>)[key]}`,
              );
            }
          }
        }
      }
    } else if (typeof example === "object" && example !== null) {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        errors.push(`${fieldName} must be an object`);
        return errors;
      }

      const requiredKeys = Object.keys(example);
      const requiredTypes: Record<string, string> = {};
      for (const key of requiredKeys) {
        requiredTypes[key] = typeof (example as Record<string, unknown>)[key];
      }

      for (const key of requiredKeys) {
        if (!(key in value)) {
          errors.push(`${fieldName} missing required key: ${key}`);
        } else if (typeof (value as Record<string, unknown>)[key] !== requiredTypes[key]) {
          errors.push(
            `${fieldName}.${key} should be ${requiredTypes[key]}, got ${typeof (value as Record<string, unknown>)[key]}`,
          );
        }
      }
    }

    return errors;
  };

  const validateRow = (data: Record<string, unknown>): string[] => {
    const errors: string[] = [];

    for (const col of editableColumns) {
      const value = data[col.name];

      if (col.required && (value === undefined || value === null || value === "")) {
        errors.push(`${col.name} is required`);
        continue;
      }

      if (value !== undefined && value !== null && value !== "") {
        if (col.type === "integer" || col.type === "serial") {
          if (typeof value !== "number" || !Number.isInteger(value)) {
            errors.push(`${col.name} must be an integer`);
          }
        } else if (col.type === "text") {
          if (typeof value !== "string") {
            errors.push(`${col.name} must be text`);
          }
        } else if (col.type === "jsonb") {
          if (typeof value !== "object") {
            errors.push(`${col.name} must be an object or array`);
          } else if (col.example) {
            const jsonbErrors = validateJSONBValue(col.name, value, col.example);
            errors.push(...jsonbErrors);
          }
        }
      }
    }

    return errors;
  };

  const { data, isLoading } = useQuery(
    orpc.gameContent.query.queryOptions({
      input: {
        gameId,
        table: tableName,
        limit: pageSize,
        offset: page * pageSize,
      },
    }),
  );

  const upsertMutation = useMutation(
    orpc.gameContent.upsert.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: orpc.gameContent.query.key(),
        });
        toast.success("Row saved");
        setEditRow(null);
        setValidationErrors([]);
      },
      onError: (error: Error) => {
        toast.error("Failed to save", { description: error.message });
      },
    }),
  );

  const deleteMutation = useMutation(
    orpc.gameContent.delete.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: orpc.gameContent.query.key(),
        });
        toast.success("Row deleted");
        setDeleteRowId(null);
      },
    }),
  );

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <div className="border rounded-lg">
        <table className="w-full">
          <thead>
            <tr className="border-b">
              {displayColumns.map((col) => (
                <th key={col.name} className="p-2 text-left text-sm font-medium">
                  {col.name}
                </th>
              ))}
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((row: Record<string, unknown>) => (
              <tr key={row.id as number} className="border-b">
                {displayColumns.map((col) => (
                  <td key={col.name} className="p-2 text-sm">
                    {col.type === "jsonb"
                      ? JSON.stringify(row[col.name])
                      : String(row[col.name] || "")}
                  </td>
                ))}
                <td className="p-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditRow(row);
                      setValidationErrors([]);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteRowId(row.id as number)}
                    className="ml-2"
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between mt-4">
        <Button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
          Previous
        </Button>
        <span>
          Page {page + 1} of {Math.ceil((data?.total || 0) / pageSize)}
        </span>
        <Button onClick={() => setPage((p) => p + 1)} disabled={!data?.hasMore}>
          Next
        </Button>
      </div>

      <Button
        onClick={() => {
          const template: Record<string, unknown> = {};
          for (const col of editableColumns) {
            if (col.example !== undefined) {
              template[col.name] = col.example;
            } else if (col.type === "text") {
              template[col.name] = "";
            } else if (col.type === "integer" || col.type === "serial") {
              template[col.name] = 0;
            } else if (col.type === "jsonb") {
              template[col.name] = [];
            } else if (col.type === "timestamp") {
              template[col.name] = new Date().toISOString();
            } else {
              template[col.name] = null;
            }
          }
          setEditRow(template);
          setValidationErrors([]);
        }}
        className="mt-4"
      >
        Add Row
      </Button>

      <Dialog
        open={!!editRow}
        onOpenChange={() => {
          setEditRow(null);
          setValidationErrors([]);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{editRow?.id ? "Edit" : "Add"} Row</DialogTitle>
          </DialogHeader>

          <DialogBody className="overflow-y-auto flex-1 space-y-4">
            <SchemaInfo columns={editableColumns} />
            <JSONEditor value={editRow || {}} onChange={setEditRow} />

            {validationErrors.length > 0 && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3">
                <div className="text-sm font-medium text-destructive mb-2">Validation Errors:</div>
                <ul className="text-sm text-destructive/90 space-y-1">
                  {validationErrors.map((error, i) => (
                    <li key={i}>• {error}</li>
                  ))}
                </ul>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              onClick={() => {
                if (editRow) {
                  const errors = validateRow(editRow);
                  if (errors.length > 0) {
                    setValidationErrors(errors);
                    return;
                  }
                  setValidationErrors([]);
                  upsertMutation.mutate({ gameId, table: tableName, data: editRow });
                }
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteRowId !== null} onOpenChange={() => setDeleteRowId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this row from the table.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteRowId !== null) {
                  deleteMutation.mutate({ gameId, table: tableName, id: deleteRowId });
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface SchemaInfoProps {
  columns: Array<{
    name: string;
    type: string;
    primaryKey?: boolean;
    required?: boolean;
    example?: unknown;
  }>;
}

function SchemaInfo({ columns }: SchemaInfoProps) {
  return (
    <div className="text-sm space-y-2 bg-muted p-3 rounded-md">
      <div className="font-medium">Expected fields:</div>
      <ul className="space-y-2 text-muted-foreground">
        {columns.map((col) => (
          <li key={col.name} className="space-y-1">
            <div className="font-mono">
              <span className="text-foreground">{col.name}</span>
              <span className="text-xs ml-2">
                ({col.type}
                {col.required && ", required"})
              </span>
            </div>
            {col.example !== undefined && (
              <div className="font-mono text-xs pl-4 text-muted-foreground">
                Example: {JSON.stringify(col.example, null, 2)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface JSONEditorProps {
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
}

function JSONEditor({ value, onChange }: JSONEditorProps) {
  const [json, setJson] = useState(JSON.stringify(value, null, 2));

  return (
    <Textarea
      value={json}
      onChange={(e) => {
        setJson(e.target.value);
        try {
          onChange(JSON.parse(e.target.value));
        } catch {
          // Invalid JSON, don't update
        }
      }}
      className="font-mono text-sm"
      rows={15}
    />
  );
}
