/**
 * Asset Types
 *
 * Pieces can be given an assetId to render with a specific image.
 * Prefab assets (see Prefabs.ts) are predefined and should be used when appropriate.
 * Custom assetIds are also supported for game-specific visuals.
 */

import type { IconKey } from "./Icons";
// =============================================================================
// MANIFEST TYPES
// =============================================================================

/** Single asset declaration. */
export interface AssetDeclaration {
  /** Human-readable description of the asset. */
  description: string;
}

/** Icon asset declaration with type-safe icon reference. */
export interface IconDeclaration extends AssetDeclaration {
  /** Reference to an icon from the Icons constant. Type-safe key. */
  iconKey?: IconKey;
}

/**
 * Asset manifest for game configuration.
 * Declare prefab sets to include and/or custom assets.
 */
export interface AssetManifest {
  /**
   * Prefab asset sets to include.
   * These are platform-provided asset libraries like "standard-playing-cards".
   * Reference by ID, and all assets in the set become available.
   */
  sets?: string[];

  /** Image assets (sprites, backgrounds, etc.) */
  images?: Record<string, AssetDeclaration>;

  /** Icon assets (small symbols, emoji-sized) */
  icons?: Record<string, IconDeclaration>;

  /** Sound assets (effects, music, etc.) */
  sounds?: Record<string, AssetDeclaration>;
}

// =============================================================================
// ASSET SET TYPE
// =============================================================================

/** Collection of related assets bundled together for convenience. */
export interface AssetSet {
  /** Unique identifier */
  id: string;

  /** Display name */
  name: string;

  /** Description of what's included */
  description?: string;

  /** Image assets in this set */
  images?: Record<string, AssetDeclaration>;

  /** Icon assets in this set (small symbols, emoji-sized) */
  icons?: Record<string, IconDeclaration>;

  /** Sound assets in this set */
  sounds?: Record<string, AssetDeclaration>;
}
