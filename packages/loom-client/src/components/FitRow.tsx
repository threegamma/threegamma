import type React from "react";
import { useEffect, useRef, useState } from "react";

export interface FitRowProps {
  children: React.ReactNode;
  /** Gap between items in pixels */
  gap?: number;
  style?: React.CSSProperties;
}

/**
 * Renders children in a row that uniformly scales down to fit the container width.
 * When content fits, it is centered. When content overflows, it scales to fill edge-to-edge.
 */
export function FitRow({ children, gap = 0, style }: FitRowProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ scale: 1, height: 0 });

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const ro = new ResizeObserver(() => {
      const available = Math.round(outer.clientWidth);
      const natural = Math.round(inner.offsetWidth);
      const naturalHeight = Math.round(inner.offsetHeight);
      const s = natural > available && available > 0 ? available / natural : 1;
      setLayout((prev) => {
        if (Math.abs(prev.scale - s) < 0.001 && Math.abs(prev.height - naturalHeight) < 1)
          return prev;
        return { scale: s, height: naturalHeight };
      });
    });

    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const { scale, height } = layout;

  return (
    <div
      ref={outerRef}
      style={{
        overflow: "hidden",
        height: scale < 1 && height > 0 ? height * scale : undefined,
        ...style,
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: "max-content",
          margin: "0 auto",
          display: "flex",
          gap,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}
