import React from "react";
import { logger } from "@/lib/logger";

interface UseSoundPlayerOptions {
  assetMap: Map<string, string>;
}

/**
 * Hook to pre-load sound assets and provide a play function
 * Only one sound plays at a time - new requests are ignored while playing
 */
export function useSoundPlayer({ assetMap }: UseSoundPlayerOptions) {
  // Cache of pre-loaded Audio objects by slug
  const audioCache = React.useRef<Map<string, HTMLAudioElement>>(new Map());
  // Track currently playing audio to prevent overlapping sounds
  const currentlyPlaying = React.useRef<HTMLAudioElement | null>(null);

  // Pre-load sound assets when assetMap changes
  React.useEffect(() => {
    const newCache = new Map<string, HTMLAudioElement>();

    // Pre-load all sound assets
    const loadPromises = Array.from(assetMap.entries()).map(([slug, url]) => {
      return new Promise<void>((resolve) => {
        if (!url) {
          resolve();
          return;
        }

        const audio = new Audio(url);
        audio.preload = "auto";

        audio.addEventListener(
          "canplaythrough",
          () => {
            newCache.set(slug, audio);
            resolve();
          },
          { once: true },
        );

        audio.addEventListener(
          "error",
          (e) => {
            logger.error(`Failed to load sound ${slug}:`, { error: e });
            resolve(); // Don't block other sounds
          },
          { once: true },
        );

        audio.load();
      });
    });

    Promise.all(loadPromises).then(() => {
      audioCache.current = newCache;
    });

    // Cleanup: pause all audio on unmount
    return () => {
      for (const audio of newCache.values()) {
        audio.pause();
        audio.src = "";
      }
    };
  }, [assetMap]);

  // Play sound function - only one sound at a time
  const playSound = React.useCallback((soundSlug: string, volume = 0.5) => {
    // Ignore if a sound is already playing
    if (currentlyPlaying.current) {
      return;
    }

    const audio = audioCache.current.get(soundSlug);

    if (!audio) {
      return;
    }

    try {
      const audioClone = audio.cloneNode(true) as HTMLAudioElement;
      audioClone.volume = volume;

      // Track this as the currently playing sound
      currentlyPlaying.current = audioClone;

      // Clear tracking when sound ends or errors
      const clearPlaying = () => {
        if (currentlyPlaying.current === audioClone) {
          currentlyPlaying.current = null;
        }
      };
      audioClone.addEventListener("ended", clearPlaying, { once: true });
      audioClone.addEventListener("error", clearPlaying, { once: true });

      audioClone.play().catch((e) => {
        logger.error(`Failed to play sound ${soundSlug}:`, { error: e });
        clearPlaying();
      });
    } catch (error) {
      logger.error(`Error playing sound ${soundSlug}:`, { error });
    }
  }, []);

  return { playSound };
}
