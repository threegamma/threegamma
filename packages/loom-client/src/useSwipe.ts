import { useDrag } from "@use-gesture/react";
import type React from "react";

export interface SwipeDirection {
  /** -1 (left), 0, or 1 (right) */
  dx: -1 | 0 | 1;
  /** -1 (up), 0, or 1 (down) */
  dy: -1 | 0 | 1;
}

export interface UseSwipeConfig {
  onSwipe: (direction: SwipeDirection) => void;
  onTap?: () => void;
  disabled?: boolean;
  /** Min px of movement to trigger a swipe. Default: 20 */
  threshold?: number;
}

interface SwipeProps {
  onPointerDown?: React.PointerEventHandler;
  onPointerUp?: React.PointerEventHandler;
  onPointerMove?: React.PointerEventHandler;
  onPointerCancel?: React.PointerEventHandler;
  onLostPointerCapture?: React.PointerEventHandler;
  onClick?: React.MouseEventHandler;
}

type SwipeBindResult = () => SwipeProps;

/**
 * Detect cardinal swipe gestures on an element, distinguishing taps from drags.
 * Returns a bind function — spread the result onto the target element.
 * Compatible with Framer Motion's motion components.
 *
 * ```tsx
 * const bind = useSwipe({ onSwipe: ({ dx, dy }) => ..., onTap: () => ... });
 * <motion.div {...bind()} className="touch-none">...</motion.div>
 * ```
 */
export function useSwipe({
  onSwipe,
  onTap,
  disabled,
  threshold = 20,
}: UseSwipeConfig): SwipeBindResult {
  const bind = useDrag(
    ({ tap, last, movement: [mx, my] }) => {
      if (tap) {
        onTap?.();
        return;
      }
      if (!last) return;

      const absMx = Math.abs(mx);
      const absMy = Math.abs(my);
      if (absMx < threshold && absMy < threshold) return;

      if (absMx > absMy) {
        onSwipe({ dx: mx > 0 ? 1 : -1, dy: 0 });
      } else {
        onSwipe({ dx: 0, dy: my > 0 ? 1 : -1 });
      }
    },
    { filterTaps: true, enabled: !disabled, threshold: [threshold, threshold] },
  );

  return () => {
    const all = bind() as Record<string, unknown>;
    const result: SwipeProps = {};
    if (all.onPointerDown) result.onPointerDown = all.onPointerDown as React.PointerEventHandler;
    if (all.onPointerUp) result.onPointerUp = all.onPointerUp as React.PointerEventHandler;
    if (all.onPointerMove) result.onPointerMove = all.onPointerMove as React.PointerEventHandler;
    if (all.onPointerCancel)
      result.onPointerCancel = all.onPointerCancel as React.PointerEventHandler;
    if (all.onLostPointerCapture)
      result.onLostPointerCapture = all.onLostPointerCapture as React.PointerEventHandler;
    if (all.onClick) result.onClick = all.onClick as React.MouseEventHandler;
    return result;
  };
}
