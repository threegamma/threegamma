#!/bin/bash

# Start script that syncs Inngest functions after deployment

echo "🚀 Starting background jobs service..."

# Function to sync with retries
sync_inngest() {
  local max_attempts=5
  local attempt=1
  local wait_time=10
  
  echo "⏳ Waiting for API service to be ready..."
  sleep 10
  
  while [ $attempt -le $max_attempts ]; do
    echo "🔄 Attempt $attempt/$max_attempts: Syncing Inngest functions..."
    
    if curl -X POST https://api.beta.fifthdoor.com/deployment/sync \
      -H "Authorization: Bearer ${DEPLOYMENT_SYNC_SECRET}" \
      -H "Content-Type: application/json" \
      --fail-with-body \
      --silent \
      --show-error; then
      echo "✅ Inngest sync successful!"
      break
    else
      echo "⚠️  Sync failed, retrying in ${wait_time}s..."
      sleep $wait_time
      attempt=$((attempt + 1))
    fi
  done
  
  if [ $attempt -gt $max_attempts ]; then
    echo "⚠️  Warning: Could not sync Inngest after $max_attempts attempts"
    echo "   Continuing anyway - functions may need manual sync"
  fi
}

# Only sync in production (when DEPLOYMENT_SYNC_SECRET is set)
if [ -n "$DEPLOYMENT_SYNC_SECRET" ]; then
  sync_inngest &  # Run in background so server can start
fi

# Start the actual server
echo "🎯 Starting Inngest server..."
bun run start
