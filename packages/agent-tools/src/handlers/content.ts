import type {
  DeleteGameContentInput,
  DeletePlayerContentInput,
  GetGameContentInput,
  GetGameContentResultData,
  GetPlayerContentInput,
  GetPlayerContentResultData,
  ListGameContentInput,
  ListGameContentResultData,
  ListPlayerContentInput,
  ListPlayerContentResultData,
  UpsertGameContentInput,
  UpsertGameContentResultData,
  UpsertPlayerContentInput,
  UpsertPlayerContentResultData,
} from "../schemas/content";
import type { ToolContext, ToolResult } from "../types";

function summarizeContent(content: unknown): string {
  if (!content || typeof content !== "object") {
    return "Empty";
  }
  const obj = content as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (Array.isArray(obj[key])) {
      return `${(obj[key] as unknown[]).length} ${key}`;
    }
  }
  const keys = Object.keys(obj);
  return keys.length > 0 ? `{${keys.join(", ")}}` : "Empty object";
}

function requireContentRepo(ctx: ToolContext): ToolResult | null {
  if (!ctx.gameId) {
    return {
      success: false,
      message:
        'No game exists yet. Create game files first (write a .ts file to "game/"), then you can manage content.',
    };
  }
  if (!ctx.loomGameContentRepository) {
    return {
      success: false,
      message: "Content repository not available in this context.",
    };
  }
  return null;
}

export async function listGameContent(
  input: ListGameContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const rows = input.contentType
      ? await ctx.loomGameContentRepository!.listByType(ctx.gameId!, input.contentType)
      : await ctx.loomGameContentRepository!.listAll(ctx.gameId!);

    if (rows.length === 0) {
      return {
        success: true,
        message: input.contentType
          ? `No "${input.contentType}" content found for this game.`
          : "No content found for this game.",
        data: { items: [] } satisfies ListGameContentResultData,
      };
    }

    const items = rows.map((row) => ({
      id: row.id,
      contentType: row.contentType,
      key: row.key,
      createdAt: row.createdAt,
      preview: summarizeContent(row.content),
    }));

    return {
      success: true,
      message: `Found ${rows.length} content item(s) for game "${ctx.gameSlug}".`,
      data: { items } satisfies ListGameContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error listing content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function getGameContent(
  input: GetGameContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const row = input.key
      ? await ctx.loomGameContentRepository!.getByKey(ctx.gameId!, input.contentType, input.key)
      : await ctx.loomGameContentRepository!.get(ctx.gameId!, input.contentType);

    if (!row) {
      return {
        success: false,
        message: input.key
          ? `No "${input.contentType}" content found with key "${input.key}".`
          : `No "${input.contentType}" content found.`,
      };
    }

    return {
      success: true,
      message: input.key
        ? `Retrieved "${input.contentType}" content with key "${input.key}".`
        : `Retrieved "${input.contentType}" content.`,
      data: {
        id: row.id,
        contentType: row.contentType,
        key: row.key,
        content: row.content,
        createdAt: row.createdAt,
      } satisfies GetGameContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error getting content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function upsertGameContent(
  input: UpsertGameContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  // Detect duplicate (contentType, key) pairs — always a bug
  const seen = new Set<string>();
  for (const item of input.items) {
    const compositeKey = `${item.contentType}:${item.key ?? ""}`;
    if (seen.has(compositeKey)) {
      const keyInfo = item.key ? ` with key "${item.key}"` : " without a key";
      return {
        success: false,
        message:
          `Duplicate (contentType, key) pair: multiple items have contentType "${item.contentType}"${keyInfo}. ` +
          `Each (contentType, key) pair maps to exactly one row — duplicates overwrite each other. ` +
          `To store multiple items of the same type, give each item a unique key.`,
      };
    }
    seen.add(compositeKey);
  }

  try {
    const itemsToUpsert = input.items.map((item) => ({
      gameId: ctx.gameId!,
      contentType: item.contentType,
      key: item.key ?? null,
      content: item.content,
      isSeeded: true,
    }));

    const rows = await ctx.loomGameContentRepository!.bulkUpsert(itemsToUpsert);

    const uniqueIds = new Set(rows.map((r) => r.id));
    const contentTypeCounts = new Map<string, number>();
    for (const row of rows) {
      const count = contentTypeCounts.get(row.contentType) ?? 0;
      contentTypeCounts.set(row.contentType, count + 1);
    }

    const summaryParts: string[] = [];
    for (const [contentType, count] of contentTypeCounts) {
      summaryParts.push(`${count} ${contentType}`);
    }

    return {
      success: true,
      message: `Saved ${uniqueIds.size} content row(s) from ${input.items.length} item(s): ${summaryParts.join(", ")}.`,
      data: {
        items: rows.map((row) => ({
          id: row.id,
          contentType: row.contentType,
          key: row.key,
        })),
      } satisfies UpsertGameContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error saving content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function deleteGameContent(
  input: DeleteGameContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const deleted = await ctx.loomGameContentRepository!.delete(input.id);
    if (!deleted) {
      return {
        success: false,
        message: `Content with ID ${input.id} not found.`,
      };
    }
    return {
      success: true,
      message: `Content with ID ${input.id} deleted.`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error deleting content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function listPlayerContent(
  input: ListPlayerContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const rows = await ctx.loomGameContentRepository!.listPlayerContent(
      ctx.gameId!,
      input.playerId,
      input.contentType,
    );

    if (rows.length === 0) {
      return {
        success: true,
        message: input.contentType
          ? `No "${input.contentType}" content found for player "${input.playerId}".`
          : `No content found for player "${input.playerId}".`,
        data: { items: [] } satisfies ListPlayerContentResultData,
      };
    }

    const items = rows.map((row) => ({
      id: row.id,
      contentType: row.contentType,
      key: row.key,
      createdAt: row.createdAt,
      preview: summarizeContent(row.content),
    }));

    return {
      success: true,
      message: `Found ${rows.length} content item(s) for player "${input.playerId}".`,
      data: { items } satisfies ListPlayerContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error listing player content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function getPlayerContent(
  input: GetPlayerContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const row = await ctx.loomGameContentRepository!.getPlayerContent(
      ctx.gameId!,
      input.playerId,
      input.contentType,
      input.key,
    );

    if (!row) {
      return {
        success: false,
        message: input.key
          ? `No "${input.contentType}" content found for player "${input.playerId}" with key "${input.key}".`
          : `No "${input.contentType}" content found for player "${input.playerId}".`,
      };
    }

    return {
      success: true,
      message: input.key
        ? `Retrieved "${input.contentType}" content for player "${input.playerId}" with key "${input.key}".`
        : `Retrieved "${input.contentType}" content for player "${input.playerId}".`,
      data: {
        id: row.id,
        contentType: row.contentType,
        key: row.key,
        content: row.content,
        createdAt: row.createdAt,
      } satisfies GetPlayerContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error getting player content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function upsertPlayerContent(
  input: UpsertPlayerContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const row = await ctx.loomGameContentRepository!.upsertPlayerContent({
      gameId: ctx.gameId!,
      playerId: input.playerId,
      contentType: input.contentType,
      key: input.key ?? null,
      content: input.content,
    });

    const keyInfo = input.key ? ` with key "${input.key}"` : "";
    return {
      success: true,
      message: `Player content "${input.contentType}"${keyInfo} saved for player "${input.playerId}". ID: ${row.id}`,
      data: {
        id: row.id,
        contentType: row.contentType,
        key: row.key,
      } satisfies UpsertPlayerContentResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error saving player content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function deletePlayerContent(
  input: DeletePlayerContentInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const err = requireContentRepo(ctx);
  if (err) return err;

  try {
    const deleted = await ctx.loomGameContentRepository!.deletePlayerContent(
      ctx.gameId!,
      input.playerId,
      input.contentType,
      input.key,
    );

    if (!deleted) {
      const keyInfo = input.key ? ` with key "${input.key}"` : "";
      return {
        success: false,
        message: `No "${input.contentType}" content${keyInfo} found for player "${input.playerId}".`,
      };
    }

    const keyInfo = input.key ? ` with key "${input.key}"` : "";
    return {
      success: true,
      message: `Player content "${input.contentType}"${keyInfo} deleted for player "${input.playerId}".`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error deleting player content: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
