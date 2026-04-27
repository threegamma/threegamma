import type { GameEvent, ToastEventData } from "@fifth-door/loom-events";
import { useCallback, useEffect, useRef, useState } from "react";
import { eventTargetsViewer } from "./eventUtils";
import { useLoomContext } from "./LoomProvider";

export interface ToastData extends ToastEventData {
  id: string;
}

export interface UseToastsResult {
  /** Currently visible toast */
  visibleToast: ToastData | null;
  /** Toasts waiting to be shown */
  queuedToasts: ToastData[];
  /** Dismiss a specific toast by id */
  dismiss: (id: string) => void;
  /** Dismiss all toasts */
  dismissAll: () => void;
}

const STAGGER_INTERVAL = 1000;

/**
 * Hook that manages toast notifications from game events.
 * Shows one toast at a time, queuing others. When queued toasts exist,
 * the visible toast is replaced after STAGGER_INTERVAL (1s) or its duration,
 * whichever is shorter.
 */
export function useToasts(): UseToastsResult {
  const { events, viewerId } = useLoomContext();
  const [allToasts, setAllToasts] = useState<ToastData[]>([]);
  const toastIdCounter = useRef(0);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibleSinceRef = useRef<number>(0);

  const visibleToast = allToasts[0] ?? null;
  const queuedToasts = allToasts.slice(1);

  const dismiss = useCallback((id: string) => {
    setAllToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setAllToasts([]);
  }, []);

  // Track when visible toast changed
  const prevVisibleIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (visibleToast?.id !== prevVisibleIdRef.current) {
      visibleSinceRef.current = Date.now();
      prevVisibleIdRef.current = visibleToast?.id ?? null;
    }
  }, [visibleToast?.id]);

  // Auto-dismiss timer
  useEffect(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }

    if (!visibleToast) return;

    const elapsed = Date.now() - visibleSinceRef.current;
    const durationRemaining = Math.max(0, visibleToast.duration - elapsed);

    let timeout: number;
    if (queuedToasts.length > 0) {
      const staggerRemaining = Math.max(0, STAGGER_INTERVAL - elapsed);
      timeout = Math.min(durationRemaining, staggerRemaining);
    } else {
      timeout = durationRemaining;
    }

    if (timeout <= 0) {
      dismiss(visibleToast.id);
      return;
    }

    dismissTimerRef.current = setTimeout(() => {
      dismiss(visibleToast.id);
    }, timeout);

    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
    };
  }, [visibleToast, queuedToasts.length, dismiss]);

  // Process incoming toast events
  useEffect(() => {
    if (!events || events.length === 0) return;

    const toastEvents = events.filter((e): e is Extract<GameEvent, { type: "toast" }> => {
      if (e.type !== "toast") return false;
      return eventTargetsViewer(e, viewerId);
    });

    if (toastEvents.length === 0) return;

    const newToasts: ToastData[] = toastEvents.map((e) => ({
      id: `toast-${++toastIdCounter.current}`,
      ...e.data,
    }));

    setAllToasts((prev) => [...prev, ...newToasts]);
  }, [events, viewerId]);

  return { visibleToast, queuedToasts, dismiss, dismissAll };
}
