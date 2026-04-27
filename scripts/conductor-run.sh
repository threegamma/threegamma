#!/bin/bash
# Run script for Conductor workspaces
# Starts the dev server with ports derived from CONDUCTOR_PORT

set -e

direnv allow

export VITE_API_PORT=$CONDUCTOR_PORT
export WEB_PORT=$((CONDUCTOR_PORT + 1))
export JOBS_PORT=$((CONDUCTOR_PORT + 2))
export INNGEST_PORT=$((CONDUCTOR_PORT + 3))
export INNGEST_BASE_URL=http://localhost:$INNGEST_PORT
export FRONTEND_URL=http://localhost:$WEB_PORT
export BETTER_AUTH_URL=http://localhost:$CONDUCTOR_PORT
export CORS_ORIGINS=http://localhost:$WEB_PORT
export BETTER_AUTH_TRUSTED_ORIGINS=http://localhost:$WEB_PORT,http://localhost:$CONDUCTOR_PORT

# Ensure Inngest container is running (no-op if already up)
docker compose -p "conduit-${CONDUCTOR_PORT}" up -d inngest
echo "Inngest dev server running at http://localhost:${INNGEST_PORT} (project: conduit-${CONDUCTOR_PORT})"

bun run dev
