// Data path resolver for game layout DSL

export function resolveDataPath(
  path: string,
  gameState: unknown,
  context: Record<string, unknown> = {},
): unknown {
  try {
    // Replace template variables like {player_id} with context values
    const resolvedPath = path.replace(/{(\w+)}/g, (_, key) => {
      if (key in context) {
        return String(context[key]);
      }
      throw new Error(`Context variable '${key}' not found`);
    });

    // Handle array access like "players[0]" or "public_players[1]"
    const pathWithArrays = resolvedPath.replace(/\[(\d+)\]/g, ".$1");

    // Handle root path "."
    if (pathWithArrays === ".") {
      return gameState;
    }

    // Split by dots and traverse the object
    const parts = pathWithArrays.split(".");
    let current = gameState;

    for (const part of parts) {
      if (current == null) {
        return undefined;
      }

      // Skip empty parts (e.g., from leading dots)
      if (part === "") {
        continue;
      }

      // Handle numeric array indices
      if (/^\d+$/.test(part)) {
        const index = parseInt(part, 10);
        if (Array.isArray(current)) {
          current = current[index];
        } else {
          return undefined;
        }
      } else {
        // Type-safe object property access
        if (typeof current === "object" && current !== null && part in current) {
          current = (current as Record<string, unknown>)[part];
        } else {
          return undefined;
        }
      }
    }

    return current;
  } catch (error) {
    console.warn(`Failed to resolve data path "${path}":`, error);
    return undefined;
  }
}

export function interpolateTemplate(template: string, data: Record<string, unknown>): string {
  if (!template) {
    return "";
  }

  // Convert to plain object to avoid prototype issues
  const plainData = JSON.parse(JSON.stringify(data));

  return template.replace(/{(\w+)}/g, (_, key) => {
    const value = plainData[key];
    return value != null ? String(value) : `{${key}}`;
  });
}
