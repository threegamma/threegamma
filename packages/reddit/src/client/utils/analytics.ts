/**
 * Client-side analytics utility that sends events to PostHog via the server proxy.
 * This avoids adding the PostHog SDK to the client bundle and works reliably
 * even with ad blockers since it goes through our own server.
 */

// Re-export shared constants from browser-safe export
export { AnalyticsEvents, CTALinkType } from "@fifth-door/utils/analytics-constants";

interface AnalyticsPayload {
  event: string;
  userId: string;
  properties: Record<string, unknown>;
}

/**
 * Track an analytics event. Fire-and-forget - doesn't block on response.
 */
export function trackEvent(
  event: string,
  userId: string | null | undefined,
  properties?: Record<string, unknown>,
): void {
  if (!userId) {
    console.debug(`Skipping analytics event ${event}: userId unavailable`);
    return;
  }

  const payload: AnalyticsPayload = {
    event,
    userId,
    properties: properties || {},
  };

  // Fire and forget - we don't want analytics to block the UI
  fetch("/api/analytics", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  }).catch((err) => {
    // Silently ignore analytics errors - they shouldn't affect user experience
    console.debug("Analytics error (non-critical):", err);
  });
}
