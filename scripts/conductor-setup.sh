#!/bin/bash
# Setup script for Conductor workspaces

set -e

echo "Setting up Conductor workspace..."

# Copy environment secrets
if [ -f "$CONDUCTOR_ROOT_PATH/.envrc.secrets" ]; then
  cp "$CONDUCTOR_ROOT_PATH/.envrc.secrets" "$CONDUCTOR_WORKSPACE_PATH/.envrc.secrets"
  echo "Copied .envrc.secrets"
fi

# Allow direnv
direnv allow

# Install dependencies
bun install

# Start a dedicated Inngest dev server for this worktree
export JOBS_PORT=$((CONDUCTOR_PORT + 2))
export INNGEST_PORT=$((CONDUCTOR_PORT + 3))
docker compose -p "conduit-${CONDUCTOR_PORT}" up -d inngest
echo "Inngest dev server running at http://localhost:${INNGEST_PORT} (project: conduit-${CONDUCTOR_PORT})"

echo "Conductor workspace setup complete!"
