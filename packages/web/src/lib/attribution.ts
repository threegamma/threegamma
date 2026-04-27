const STORAGE_KEY = "fifthdoor_source";

export function captureAttribution(): void {
  if (typeof window === "undefined") return;

  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) return;

  const source = new URLSearchParams(window.location.search).get("utm_source");
  if (source) {
    localStorage.setItem(STORAGE_KEY, source);
  }
}

export function getStoredSource(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function clearStoredSource(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
