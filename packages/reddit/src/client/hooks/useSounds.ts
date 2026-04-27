import React from "react";

interface UseSoundsResult {
  playSound: (soundSlug: string, volume?: number) => void;
  isLoaded: boolean;
}

/**
 * Simple hook for preloading and playing sounds.
 * Sounds are played via realtime events from the server.
 */
export function useSounds(): UseSoundsResult {
  const audioCache = React.useRef<Map<string, HTMLAudioElement>>(new Map());
  const [isLoaded, setIsLoaded] = React.useState(false);

  // Pre-load sound assets on mount
  React.useEffect(() => {
    const knownSounds = ["buzz", "chime"];
    const newCache = new Map<string, HTMLAudioElement>();

    console.log("[useSounds] Starting to preload sounds:", knownSounds);

    const loadPromises = knownSounds.map((slug) => {
      return new Promise<void>((resolve) => {
        const url = `/${slug}.mp4`;
        console.log(`[useSounds] Loading sound: ${slug} from ${url}`);
        const audio = new Audio(url);
        audio.preload = "auto";

        audio.addEventListener(
          "canplaythrough",
          () => {
            console.log(`[useSounds] ✅ Sound loaded successfully: ${slug}`);
            newCache.set(slug, audio);
            resolve();
          },
          { once: true },
        );

        audio.addEventListener(
          "error",
          (e) => {
            console.error(`[useSounds] ❌ Failed to load sound: ${slug}`, e);
            resolve();
          },
          { once: true },
        );

        audio.load();
      });
    });

    Promise.all(loadPromises).then(() => {
      audioCache.current = newCache;
      setIsLoaded(true);
      console.log("[useSounds] ✅ All sounds preloaded. Cache keys:", Array.from(newCache.keys()));
    });

    return () => {
      for (const audio of newCache.values()) {
        audio.pause();
        audio.src = "";
      }
    };
  }, []);

  const playSound = React.useCallback((soundSlug: string, volume = 0.5) => {
    console.log(`[useSounds] 🔊 playSound called with: "${soundSlug}", volume: ${volume}`);
    console.log(`[useSounds] Cache has keys:`, Array.from(audioCache.current.keys()));
    
    const audio = audioCache.current.get(soundSlug);

    if (!audio) {
      console.warn(`[useSounds] ❌ Sound not found in cache: "${soundSlug}"`);
      return;
    }

    console.log(`[useSounds] ✅ Found audio element for: "${soundSlug}"`);

    try {
      const audioClone = audio.cloneNode(true) as HTMLAudioElement;
      audioClone.volume = volume;

      console.log(`[useSounds] Attempting to play: "${soundSlug}"`);
      const playPromise = audioClone.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            console.log(`[useSounds] ✅ Successfully playing: "${soundSlug}"`);
          })
          .catch((err) => {
            console.error(`[useSounds] ❌ Failed to play ${soundSlug}:`, err);
          });
      }
    } catch (error) {
      console.error(`[useSounds] ❌ Error playing ${soundSlug}:`, error);
    }
  }, []);

  return { playSound, isLoaded };
}

