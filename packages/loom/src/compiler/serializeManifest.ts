import { z } from "zod";
import type { GameManifest } from "../sdk/core/Manifest";
import type { ContentManifest } from "../sdk/core/services";

/**
 * Serialized content type definition with JSON Schema instead of Zod schema.
 */
export interface SerializedContentTypeDefinition {
  description: string;
  jsonSchema: Record<string, unknown>;
}

/**
 * Serialized content manifest with JSON Schemas instead of Zod schemas.
 */
export type SerializedContentManifest = Record<string, SerializedContentTypeDefinition>;

/**
 * Game manifest with content schemas converted to JSON Schema for DB storage.
 */
export interface SerializedGameManifest extends Omit<GameManifest, "content" | "playerContent"> {
  content?: SerializedContentManifest;
  playerContent?: SerializedContentManifest;
}

/**
 * Convert ContentManifest entries (with Zod schemas) to SerializedContentManifest (with JSON Schemas).
 */
function serializeContentTypeDefinitions(manifest: ContentManifest): SerializedContentManifest {
  const result: SerializedContentManifest = {};
  for (const [key, def] of Object.entries(manifest)) {
    result[key] = {
      description: def.description,
      jsonSchema: z.toJSONSchema(def.schema) as Record<string, unknown>,
    };
  }
  return result;
}

/**
 * Serialize content schemas in a GameManifest to JSON Schema format.
 * Returns a manifest with content/playerContent Zod schemas converted to JSON Schema.
 */
export function serializeContentSchemas(manifest: GameManifest): SerializedGameManifest {
  const { content, playerContent, ...rest } = manifest;
  const result: SerializedGameManifest = { ...rest };

  if (content) {
    result.content = serializeContentTypeDefinitions(content);
  }

  if (playerContent) {
    result.playerContent = serializeContentTypeDefinitions(playerContent);
  }

  return result;
}
