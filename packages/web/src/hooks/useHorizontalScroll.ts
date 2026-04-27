import { type RefObject, useCallback, useEffect, useRef } from "react";

export function useHorizontalScroll(): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);

  const onWheel = useCallback((e: WheelEvent) => {
    const el = ref.current;
    if (!el || !e.deltaY || e.deltaX) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;

    const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
    const atEnd = el.scrollLeft >= maxScroll && e.deltaY > 0;
    if (atStart || atEnd) return;

    e.preventDefault();
    el.scrollLeft += e.deltaY;
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  return ref;
}
