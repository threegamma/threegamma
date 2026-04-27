import type { GameAction } from "@fifth-door/loom";
import type { ToolData } from "@fifth-door/schemas";

const TOOL_LOADING_MESSAGES: Record<string, string> = {
  search: "Researching the framework...",
  grep: "Searching code...",
  readFile: "Reading reference code...",
  writeFile: "Writing code...",
  editFile: "Editing code...",
  deleteFile: "Cleaning up...",
  listFiles: "Exploring files...",
  bash: "Running command...",
  compile: "Checking for errors...",
  lint: "Checking code quality...",
  generateAsset: "Creating artwork...",
  generateCoverArt: "Creating cover art...",
  startBuilding: "Starting to build...",
  startGame: "Starting test game...",
  observeGame: "Observing game state...",
  takeAction: "Testing action...",
  submitInput: "Testing input...",
  brainstorm: "Brainstorming ideas...",
  getGameContent: "Getting game content...",
  listGameContent: "Listing content...",
};

export function getToolLoadingMessage(toolName: string | null): string {
  if (!toolName) return "Working...";
  return TOOL_LOADING_MESSAGES[toolName] ?? "Working...";
}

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
      return action?.name ?? null;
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

export function summarizeToolOutput(
  toolName: string | null,
  toolOutput: ToolData,
): { summary: string[] | null; success: boolean } {
  if (!toolName || !toolOutput) return { summary: null, success: true };

  const success = (toolOutput.success as boolean) !== false;

  switch (toolName) {
    case "search": {
      const message = toolOutput.message as string | undefined;
      const data = toolOutput.data as { results?: string } | undefined;
      if (!data?.results) return { summary: message ? [message] : null, success };
      const fileMatches = data.results.matchAll(/--- Result \d+ \[\w+\] (\S+)/g);
      const files = [...fileMatches].map((m) => m[1]);
      if (files.length === 0) return { summary: message ? [message] : null, success };
      return { summary: [...new Set(files)], success };
    }
    case "grep": {
      const data = toolOutput.data as { matches?: string } | undefined;
      if (!data?.matches) {
        const message = toolOutput.message as string | undefined;
        return { summary: message ? [message] : null, success };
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
      if (fileMap.size === 0)
        return { summary: [`${lines.length} match${lines.length === 1 ? "" : "es"}`], success };
      return {
        summary: [...fileMap.entries()].map(([file, count]) => `${file} (${count})`),
        success,
      };
    }
    case "compile": {
      if (success) return { summary: null, success };
      const data = toolOutput.data as
        | {
            errors?: Array<{ file: string; line: number; code: string; message: string }>;
          }
        | undefined;
      if (data?.errors?.length) {
        return {
          summary: data.errors
            .slice(0, 10)
            .map((e) => `${e.file}:${e.line} ${e.code}: ${e.message}`),
          success,
        };
      }
      const message = toolOutput.message as string | undefined;
      return { summary: message ? [message] : null, success };
    }
    case "lint": {
      if (success) return { summary: null, success };
      const data = toolOutput.data as
        | {
            errors?: Array<{ file: string; line: number; rule: string; message: string }>;
          }
        | undefined;
      if (data?.errors?.length) {
        return {
          summary: data.errors
            .slice(0, 10)
            .map((e) => `${e.file}:${e.line} ${e.rule}: ${e.message}`),
          success,
        };
      }
      const message = toolOutput.message as string | undefined;
      return { summary: message ? [message] : null, success };
    }
    default: {
      if (!success) {
        const message = toolOutput.message as string | undefined;
        return { summary: message ? [message] : null, success };
      }
      return { summary: null, success };
    }
  }
}
