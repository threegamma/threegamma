import type React from "react";
import { cn } from "../lib/utils";

export interface ImageProps {
  src: string;
  borderRadius?: number;
  /** Pixels to crop from each edge of the image (default: 1) */
  crop?: number;
  /** How the image fits its container (default: "cover") */
  fit?: "cover" | "contain";
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Renders an image that fills its parent, cropped by `crop` pixels on each edge.
 * Useful for hiding borders baked into image assets.
 */
export function Image({
  src,
  borderRadius = 6,
  crop = 1,
  fit = "cover",
  style,
  className,
}: ImageProps) {
  return (
    <div
      className={cn("w-full h-full shadow-sm pointer-events-none", className)}
      style={{
        borderRadius,
        overflow: "hidden",
        backgroundImage: `url(${src})`,
        backgroundSize:
          fit === "contain" ? "contain" : `calc(100% + ${crop * 2}px) calc(100% + ${crop * 2}px)`,
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundClip: "padding-box",
        ...style,
      }}
    />
  );
}
