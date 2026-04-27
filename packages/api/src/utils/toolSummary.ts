import type { GameAction } from "@fifth-door/loom";

type ToolData = Record<string, unknown> | null;

/**
 * Extract a short, human-readable summary of a tool's key arguments.
 */
export function summarizeToolInput(toolName: string | null, toolInput: ToolData): string | null {
  if (!toolName || !toolInput) return null;

  switch (toolName) {
    case "search": {
      const queries = toolInput.queries as Array<{ query: string }> | undefined;
      if (queries?.length) return queries.map((q) => q.query).join(", ");
      return null;
    }
    case "grep":
      return [toolInput.pattern, toolInput.path].filter(Boolean).join(" in ") || null;
    case "readFile":
    case "writeFile":
    case "editFile":
    case "deleteFile":
    case "listFiles":
      return (toolInput.path as string) || null;
    case "bash":
      return (toolInput.command as string) || null;
    case "brainstorm":
      return (toolInput.prompt as string) || null;
    case "generateCoverArt":
      return (toolInput.gameTitle as string) || null;
    case "observeGame":
      return toolInput.playerId != null ? `player ${toolInput.playerId}` : null;
    case "takeAction": {
      const action = toolInput.action as GameAction | undefined;
      if (!action) return null;
      return `${action.name}${action.data ? `: ${JSON.stringify(action.data)}` : ""}`;
    }
    case "submitInput": // kept for historical tool messages
      return [toolInput.inputId, toolInput.value].filter(Boolean).join(": ") || null;
    case "getGameContent":
    case "listGameContent":
      return (toolInput.contentType as string) || null;
    default:
      return null;
  }
}

/**
 * Extract a compact summary of tool output for expandable display.
 * Returns an array of lines, or null if no useful summary.
 */
export function summarizeToolOutput(
  toolName: string | null,
  toolOutput: ToolData,
): string[] | null {
  if (!toolName || !toolOutput) return null;

  switch (toolName) {
    case "search": {
      const message = toolOutput.message as string | undefined;
      const data = toolOutput.data as { results?: string } | undefined;
      if (!data?.results) return message ? [message] : null;
      const fileMatches = data.results.matchAll(/--- Result \d+ \[\w+\] (\S+)/g);
      const files = [...fileMatches].map((m) => m[1]);
      if (files.length === 0) return message ? [message] : null;
      return [...new Set(files)];
    }
    case "grep": {
      const data = toolOutput.data as { matches?: string } | undefined;
      if (!data?.matches) {
        const message = toolOutput.message as string | undefined;
        return message ? [message] : null;
      }
      const lines = data.matches.split("\n").filter(Boolean);
      const fileMap = new Map<string, number>();
      for (const line of lines) {
        const colonIdx = line.indexOf(":");
        if (colonIdx > 0) {
          const file = line.slice(0, colonIdx);
          fileMap.set(file, (fileMap.get(file) ?? 0) + 1);
        }
      }
      if (fileMap.size === 0) return [`${lines.length} match${lines.length === 1 ? "" : "es"}`];
      return [...fileMap.entries()].map(([file, count]) => `${file} (${count})`);
    }
    case "compile": {
      if (toolOutput.success) return null;
      const data = toolOutput.data as
        | {
            errors?: Array<{ file: string; line: number; code: string; message: string }>;
          }
        | undefined;
      if (data?.errors?.length) {
        return data.errors.slice(0, 10).map((e) => `${e.file}:${e.line} ${e.code}: ${e.message}`);
      }
      const message = toolOutput.message as string | undefined;
      return message ? [message] : null;
    }
    case "lint": {
      if (toolOutput.success) return null;
      const data = toolOutput.data as
        | {
            errors?: Array<{ file: string; line: number; rule: string; message: string }>;
          }
        | undefined;
      if (data?.errors?.length) {
        return data.errors.slice(0, 10).map((e) => `${e.file}:${e.line} ${e.rule}: ${e.message}`);
      }
      const message = toolOutput.message as string | undefined;
      return message ? [message] : null;
    }
    default: {
      if (!toolOutput.success) {
        const message = toolOutput.message as string | undefined;
        return message ? [message] : null;
      }
      return null;
    }
  }
}
