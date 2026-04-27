import { useEffect, useRef } from "react";

const EDGE_ZONE = 24;
const SWIPE_MIN = 60;
const MAX_VERTICAL = 80;

export function useEdgeSwipeNavigation(
  onSwipeLeft: (() => void) | null,
  onSwipeRight: (() => void) | null,
) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!onSwipeLeft && !onSwipeRight) return;

    let startX = 0;
    let startY = 0;
    let isEdgeSwipe = false;

    const handleStart = (x: number, y: number) => {
      startX = x;
      startY = y;
      const w = window.innerWidth;
      isEdgeSwipe = x < EDGE_ZONE || x > w - EDGE_ZONE;
    };

    const handleEnd = (x: number, y: number) => {
      if (!isEdgeSwipe) return;
      const dx = x - startX;
      const dy = Math.abs(y - startY);
      if (dy > MAX_VERTICAL) return;

      if (dx > SWIPE_MIN && onSwipeRight) {
        onSwipeRight();
      } else if (dx < -SWIPE_MIN && onSwipeLeft) {
        onSwipeLeft();
      }
    };

    const onTouchStart = (e: TouchEvent) => handleStart(e.touches[0].clientX, e.touches[0].clientY);
    const onTouchEnd = (e: TouchEvent) =>
      handleEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    const onMouseDown = (e: MouseEvent) => handleStart(e.clientX, e.clientY);
    const onMouseUp = (e: MouseEvent) => handleEnd(e.clientX, e.clientY);

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("mouseup", onMouseUp);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("mouseup", onMouseUp);
    };
  }, [onSwipeLeft, onSwipeRight]);

  return ref;
}
