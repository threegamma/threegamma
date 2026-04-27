import { motion } from "framer-motion";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

export interface FanItem {
  id: string;
  interactive?: boolean;
}

export interface FanProps<T extends FanItem> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  layout?: "row" | "arc";
  defaultOverlap?: number;
  maxOverlapFraction?: number;
  arcDegrees?: number;
  spring?: { type: "spring"; stiffness: number; damping: number } | false;
  enableLayoutId?: boolean;
  style?: React.CSSProperties;
}

const DEFAULT_OVERLAP = -20;
const DEFAULT_MAX_OVERLAP_FRACTION = 0.8;
const DEFAULT_SPRING = { type: "spring" as const, stiffness: 500, damping: 30 };

export function Fan<T extends FanItem>({
  items,
  renderItem,
  layout = "row",
  defaultOverlap = DEFAULT_OVERLAP,
  maxOverlapFraction = DEFAULT_MAX_OVERLAP_FRACTION,
  arcDegrees: arcDegreesProp,
  spring = DEFAULT_SPRING,
  enableLayoutId = true,
  style,
}: FanProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [itemWidth, setItemWidth] = useState(0);

  useEffect(() => {
    if (layout !== "row" || !containerRef.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      setContainerWidth((prev) => (Math.abs(prev - w) < 1 ? prev : w));
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [layout]);

  const firstItemRef = useCallback((el: HTMLDivElement | null) => {
    if (el) {
      setItemWidth(el.offsetWidth);
    }
  }, []);

  const transition = spring ? spring : undefined;
  const count = items.length;

  if (layout === "arc") {
    const totalArc = arcDegreesProp ?? Math.min(20 + count * 4, 50);
    const startAngle = -totalArc / 2;
    const angleStep = count > 1 ? totalArc / (count - 1) : 0;

    return (
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          ...style,
        }}
      >
        {items.map((item, i) => {
          const angle = count === 1 ? 0 : startAngle + i * angleStep;
          return (
            <motion.div
              key={item.id}
              style={{
                position: "absolute",
                transformOrigin: "bottom center",
                zIndex: i,
              }}
              initial={{ rotate: 0, scale: 0.8, opacity: 0 }}
              animate={{ rotate: angle, scale: 1, opacity: 1 }}
              whileHover={item.interactive ? { y: -8 } : undefined}
              transition={transition}
            >
              {renderItem(item, i)}
            </motion.div>
          );
        })}
      </div>
    );
  }

  const neededGap =
    itemWidth > 0 && count > 1 ? (containerWidth - count * itemWidth) / (count - 1) : 0;
  const computedGap =
    itemWidth > 0 && containerWidth > 0 && neededGap < defaultOverlap
      ? Math.max(neededGap, -itemWidth * maxOverlapFraction)
      : defaultOverlap;

  return (
    <div
      ref={containerRef}
      style={{
        display: "flex",
        justifyContent: "center",
        ...style,
      }}
    >
      {items.map((item, i) => (
        <motion.div
          key={item.id}
          ref={i === 0 ? firstItemRef : undefined}
          layout
          layoutId={enableLayoutId ? item.id : undefined}
          style={{
            marginLeft: i === 0 ? 0 : computedGap,
            zIndex: i,
          }}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={item.interactive ? { y: -8 } : undefined}
          transition={transition}
        >
          {renderItem(item, i)}
        </motion.div>
      ))}
    </div>
  );
}
