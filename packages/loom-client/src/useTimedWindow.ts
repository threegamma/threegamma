import { useEffect, useRef, useState } from "react";
import { useLoomContext } from "./LoomProvider";

export interface TimedWindowOptions {
  /** Server timestamp (ms) when the window opens. null = inactive. */
  startAt: number | null;
  /** How long the window stays open (ms). */
  durationMs: number;
  /** Unique ID per window instance. New ID = new window */
  instanceId: number;
  /** Called once when the window expires. */
  onExpire?: () => void;
  /** When true, stops polling and won't fire onExpire. Default: false. */
  disabled?: boolean;
}

export interface TimedWindowResult {
  /** Whether the window is currently active (visible). */
  isActive: boolean;
  /** Milliseconds remaining in the window. 0 if expired. */
  timeRemainingMs: number;
  /** 0 at window start, 1 at expiration. */
  progress: number;
}

const POLL_MS = 50;
const GRACE_MS = 150;
const EXPIRE_BUFFER_MS = 200;

/**
 * Derives real-time visibility from server-scheduled timed windows and
 * fires an expiration callback when the window closes.
 *
 * Handles clock drift, stale closures, instance deduplication, and
 * automatic cleanup on game completion.
 */
export function useTimedWindow(options: TimedWindowOptions): TimedWindowResult {
  const { startAt, durationMs, instanceId, onExpire, disabled = false } = options;

  const { isComplete } = useLoomContext();
  const stopped = isComplete || disabled;

  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  const stoppedRef = useRef(stopped);
  useEffect(() => {
    stoppedRef.current = stopped;
  });

  // Polling tick — forces re-render to recompute derived values
  const [, setTick] = useState(0);
  useEffect(() => {
    if (stopped) return;
    const id = setInterval(() => setTick((t) => t + 1), POLL_MS);
    return () => clearInterval(id);
  }, [stopped]);

  // Schedule expiration callback — re-schedules on new instance or timing changes
  const expiredIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (startAt == null || stoppedRef.current) return;

    const expiresAt = startAt + durationMs + GRACE_MS + EXPIRE_BUFFER_MS;
    const delay = Math.max(0, expiresAt - Date.now());
    const id = instanceId;

    const t = setTimeout(() => {
      if (!stoppedRef.current && expiredIdRef.current !== id) {
        expiredIdRef.current = id;
        onExpireRef.current?.();
      }
    }, delay);

    return () => clearTimeout(t);
  }, [instanceId, startAt, durationMs]);

  // Derive visibility + progress from current time (recomputed every tick)
  if (startAt == null || stopped) {
    return { isActive: false, timeRemainingMs: 0, progress: 0 };
  }

  const now = Date.now();
  const endAt = startAt + durationMs + GRACE_MS;
  const timeRemainingMs = Math.max(0, endAt - now);
  const elapsed = now - startAt;
  const total = durationMs + GRACE_MS;
  const progress = total > 0 ? Math.min(1, Math.max(0, elapsed / total)) : 0;
  const isActive = now >= startAt && now < endAt;

  return { isActive, timeRemainingMs, progress };
}
