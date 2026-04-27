import { useCallback } from "react";
import { useLoomContext } from "./LoomProvider";

/**
 * Returns a function that resolves an asset ID to its URL.
 * Returns undefined if the asset isn't loaded.
 */
export function useAsset(): (assetId: string) => string | undefined {
  const ctx = useLoomContext();
  return useCallback((assetId: string) => ctx.assets.get(assetId), [ctx.assets]);
}
