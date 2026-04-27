/** iOS-style signal bars icon */
export function SignalBarsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 14" fill="currentColor" className={className} aria-hidden="true">
      <rect x="0" y="10" width="3" height="4" rx="0.5" />
      <rect x="5" y="7" width="3" height="7" rx="0.5" />
      <rect x="10" y="4" width="3" height="10" rx="0.5" />
      <rect x="15" y="0" width="3" height="14" rx="0.5" />
    </svg>
  );
}

/** iOS-style battery icon (no percentage text) */
export function BatteryIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 27 13" fill="currentColor" className={className} aria-hidden="true">
      {/* Battery body outline */}
      <rect
        x="0"
        y="0"
        width="24"
        height="13"
        rx="3"
        stroke="currentColor"
        strokeWidth="1"
        fill="none"
      />
      {/* Battery fill (approximately 70% full) */}
      <rect x="2" y="2" width="15" height="9" rx="1.5" />
      {/* Battery tip */}
      <path d="M25 4v5a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Z" />
    </svg>
  );
}
