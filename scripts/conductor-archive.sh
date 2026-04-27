#!/bin/bash
# Archive script for Conductor workspaces
# Stops the Inngest container and cleans up dependencies

COMPOSE_PROJECT="conduit-${CONDUCTOR_PORT}"
docker compose -p "$COMPOSE_PROJECT" down inngest 2>/dev/null || true

rm -rf node_modules
