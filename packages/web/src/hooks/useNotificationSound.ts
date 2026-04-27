import React from "react";

const SOUND_URL = "/sounds/build-ready.wav";

export function useNotificationSound() {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    const audio = new Audio(SOUND_URL);
    audio.preload = "auto";
    audio.load();
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = "";
    };
  }, []);

  const playBuildReady = React.useCallback(() => {
    if (typeof document === "undefined" || !document.hidden) return;

    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = 0.25;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }, []);

  return { playBuildReady };
}
