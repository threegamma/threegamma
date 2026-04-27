import { FastAverageColor } from "fast-average-color";
import { useEffect, useState } from "react";

interface DominantColorResult {
  hex: string;
  rgba: string;
  isDark: boolean;
  isLight: boolean;
  isLoading: boolean;
}

// Brand primary (#074030) - used when no cover image is available
const DEFAULT_COLOR: DominantColorResult = {
  hex: "#074030",
  rgba: "rgba(7, 64, 48, 1)",
  isDark: true,
  isLight: false,
  isLoading: true,
};

const fac = new FastAverageColor();

export function useDominantColor(imageUrl: string | null | undefined): DominantColorResult {
  const [result, setResult] = useState<DominantColorResult>(DEFAULT_COLOR);

  useEffect(() => {
    if (!imageUrl) {
      setResult({ ...DEFAULT_COLOR, isLoading: false });
      return;
    }

    let cancelled = false;

    setResult((prev) => ({ ...prev, isLoading: true }));

    fac
      .getColorAsync(imageUrl, {
        algorithm: "dominant",
        mode: "speed",
        crossOrigin: "anonymous",
      })
      .then((color) => {
        if (cancelled) return;
        setResult({
          hex: color.hex,
          rgba: color.rgba,
          isDark: color.isDark,
          isLight: color.isLight,
          isLoading: false,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setResult({ ...DEFAULT_COLOR, isLoading: false });
      });

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  return result;
}
