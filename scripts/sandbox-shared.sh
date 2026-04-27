#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

envrc_local="${ROOT_DIR}/.envrc.local"
if [ -f "$envrc_local" ]; then
  sed -i '' '/^export E2B_TEMPLATE=/d' "$envrc_local"
  direnv allow "$ROOT_DIR"
fi

echo "Done. Your dev server will now use the shared template: fifth-door/sandbox-dev"
