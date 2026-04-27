import { createContext, type ReactNode, useContext } from "react";
import { extractEmoji, isEmojiFallback } from "../../utils";

interface AssetContextValue {
  /**
   * Get resolved value for an asset ID.
   * Returns either a URL string or "emoji:X" for emoji fallbacks.
   * Returns undefined if asset not found.
   */
  getAssetValue: (assetId: string) => string | undefined;

  /** Check if an asset is available */
  hasAsset: (assetId: string) => boolean;

  /**
   * Get image URL for an asset ID (skips emoji fallbacks).
   * Use this when you specifically need an image URL.
   */
  getAssetUrl: (assetId: string) => string | undefined;

  /**
   * Get emoji for an asset ID (if it's an emoji fallback).
   * Use this when you need to render an emoji.
   */
  getEmoji: (assetId: string) => string | undefined;
}

const AssetContext = createContext<AssetContextValue>({
  getAssetValue: () => undefined,
  hasAsset: () => false,
  getAssetUrl: () => undefined,
  getEmoji: () => undefined,
});

interface AssetProviderProps {
  assetMap: Map<string, string>;
  children: ReactNode;
}

export function AssetProvider({ assetMap, children }: AssetProviderProps) {
  const value: AssetContextValue = {
    getAssetValue: (assetId: string) => assetMap.get(assetId),

    hasAsset: (assetId: string) => assetMap.has(assetId),

    getAssetUrl: (assetId: string) => {
      const val = assetMap.get(assetId);
      if (!val || isEmojiFallback(val)) return undefined;
      return val;
    },

    getEmoji: (assetId: string) => {
      const val = assetMap.get(assetId);
      if (!val) return undefined;
      return extractEmoji(val) ?? undefined;
    },
  };

  return <AssetContext.Provider value={value}>{children}</AssetContext.Provider>;
}

export function useAssets() {
  return useContext(AssetContext);
}
