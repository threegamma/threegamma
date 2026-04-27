#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
LOG_DIR="$ROOT_DIR/logs"
LOG_FILE="$LOG_DIR/dev.log"

mkdir -p "$LOG_DIR"

# Load environment variables via direnv if available
if command -v direnv &> /dev/null; then
  eval "$(direnv export bash 2>/dev/null || true)"
fi

# Truncate the log file on each run
> "$LOG_FILE"

# Clear terminal before streaming logs
if [[ -t 1 ]]; then
  printf '\033[2J\033[H'
fi

echo "Dev logs: $LOG_FILE"

bunx turbo dev dev:jobs \
  --no-update-notifier \
  --output-logs=full \
  --log-prefix=none \
  --filter=@fifth-door/api \
  --filter=@fifth-door/web \
  --filter=@fifth-door/deno-worker \
  --filter=@fifth-door/background-jobs \
  2>&1 | awk '
    BEGIN {
      seen_output = 0
      last_was_blank = 0
    }
    /^turbo [0-9]/ { next }
    /^• Packages in scope:/ { next }
    /^• Running / { next }
    /^• Remote caching disabled/ { next }
    /^cache (bypass|miss|hit),/ { next }
    /^ Tasks:/ { next }
    /^Cached:/ { next }
    /^  Time:/ { next }
    /^> @fifth-door\// { next }
    /^> (LOG_SERVICE=|PORT=|vite |deno task|tsx )/ { next }
    /^[[:space:]]*$/ {
      if (!seen_output || last_was_blank) {
        next
      }
      print ""
      fflush()
      last_was_blank = 1
      next
    }
    {
      print
      fflush()
      seen_output = 1
      last_was_blank = 0
    }
  ' | tee "$LOG_FILE"
