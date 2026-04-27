import type React from "react";
import { useEffect, useRef, useState } from "react";

export interface FitColumnProps {
  children: React.ReactNode;
  /** Minimum scale before falling back to scroll (default: 0.75) */
  minScale?: number;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Renders children that uniformly scale down to fit the container height.
 * When content fits, no transformation is applied. When content overflows
 * vertically, it scales down uniformly. When the required scale drops below
 * `minScale`, enables vertical scroll. Horizontal overflow enables scroll.
 */
export function FitColumn({ children, minScale = 0.75, style, className }: FitColumnProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);
  const [, forceRender] = useState(0);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const measure = () => {
      const available = Math.round(outer.clientHeight);

      inner.style.height = "auto";
      inner.style.width = "";
      inner.style.transform = "";
      inner.style.marginBottom = "";
      const natural = Math.round(inner.scrollHeight);

      const s = natural > available + 2 && available > 0 ? available / natural : 1;
      const clamped = Math.max(s, minScale);

      if (clamped < 1) {
        inner.style.height = "";
        inner.style.width = `${100 / clamped}%`;
        inner.style.transform = `scale(${clamped})`;
        if (s < minScale) {
          inner.style.marginBottom = `-${natural * (1 - clamped)}px`;
        }
      } else {
        inner.style.height = "100%";
      }

      if (Math.abs(scaleRef.current - s) >= 0.005) {
        scaleRef.current = s;
        forceRender((n) => n + 1);
      }
    };

    const ro = new ResizeObserver(measure);
    ro.observe(outer);

    const mo = new MutationObserver(measure);
    mo.observe(inner, { childList: true, subtree: true });

    measure();

    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [minScale]);

  const scale = scaleRef.current;
  const shouldScrollY = scale < minScale;

  return (
    <div
      ref={outerRef}
      className={className}
      style={{
        overflowY: shouldScrollY ? "auto" : "hidden",
        overflowX: "auto",
        height: "100%",
        ...style,
      }}
    >
      <div
        ref={innerRef}
        style={{
          height: "100%",
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}
