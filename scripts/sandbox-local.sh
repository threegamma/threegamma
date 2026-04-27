#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

name=$(git config user.name | tr '[:upper:]' '[:lower:]' | tr ' ' '-')
template="fifth-door/sandbox-dev-${name}"

echo "Building personal sandbox template: ${template}"
E2B_TEMPLATE="${template}" bun run --filter @fifth-door/sandbox build-template

envrc_local="${ROOT_DIR}/.envrc.local"
if [ -f "$envrc_local" ] && grep -q '^export E2B_TEMPLATE=' "$envrc_local"; then
  sed -i '' "s|^export E2B_TEMPLATE=.*|export E2B_TEMPLATE=${template}|" "$envrc_local"
else
  echo "export E2B_TEMPLATE=${template}" >> "$envrc_local"
fi

direnv allow "$ROOT_DIR"
echo "Done. Your dev server will now use: ${template}"
