import { useLoomContext } from "./LoomProvider";
import type { PlatformContext } from "./types";

export function usePlatform(): PlatformContext | null {
  const ctx = useLoomContext();
  return ctx.platform ?? null;
}
