/**
 * Environment utilities for cross-platform development.
 *
 * This module handles dynamic URL detection so that the same dev server
 * works across multiple platforms:
 * - Local browser: localhost:5173 → API at localhost:4444
 * - Android emulator: 10.0.2.2:5173 → API at 10.0.2.2:4444
 * - iOS simulator/device: 192.168.x.x:5173 → API at 192.168.x.x:4444
 *
 * Port configuration (for running multiple worktrees):
 * - VITE_API_PORT: Controls API server port (default: 4444)
 * - WEB_PORT: Controls Vite dev server port (default: 5173)
 * - Example: VITE_API_PORT=4445 WEB_PORT=5174 bun run dev
 */

const DEFAULT_API_PORT = "4444";

/**
 * Get the API URL, dynamically detecting it based on the current hostname
 * when running in development mode.
 *
 * In development: Always derives the API URL from window.location to support
 * cross-platform testing (localhost, Android emulator, iOS simulator).
 *
 * In production: Uses the explicitly configured VITE_API_URL.
 */
export function getApiUrl(): string {
  // In production, use the configured URL
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  // In development, derive from current location to support cross-platform testing
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const { protocol, hostname } = window.location;

    // For local development (localhost, Android emulator, local IP), use configured API port directly
    const isLocalDev =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "10.0.2.2" ||
      hostname.startsWith("192.168.");

    if (isLocalDev) {
      const apiPort = import.meta.env.VITE_API_PORT || DEFAULT_API_PORT;
      return `${protocol}//${hostname}:${apiPort}`;
    }

    // For tunneled access (cloudflared, etc.), use same-origin - Vite proxy handles routing
    return window.location.origin;
  }

  // Fallback for SSR or non-browser environments
  const apiPort = import.meta.env.VITE_API_PORT || DEFAULT_API_PORT;
  return `http://localhost:${apiPort}`;
}

/**
 * Get the frontend URL, dynamically detecting it based on the current hostname.
 */
export function getFrontendUrl(): string {
  if (import.meta.env.VITE_FRONTEND_URL) {
    return import.meta.env.VITE_FRONTEND_URL;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "http://localhost:5173";
}

/**
 * Check if we're using HTTPS based on the current protocol.
 */
export function isHttps(): boolean {
  if (typeof window !== "undefined") {
    return window.location.protocol === "https:";
  }
  return false;
}
