#!/bin/bash
# Quick tunnel script for sharing local dev with teammates
#
# Usage:
#   ./scripts/tunnel.sh          # Start tunnel (shows URL)
#   ./scripts/tunnel.sh <url>    # Configure env for existing tunnel URL
#
# Steps:
#   1. Run: ./scripts/tunnel.sh
#   2. Copy the https://*.trycloudflare.com URL
#   3. In another terminal: ./scripts/tunnel.sh <paste-url>
#   4. Then: direnv allow && bun run dev
#   5. Share the URL with teammates!

if [ -z "$1" ]; then
  echo "Starting cloudflared tunnel on port 5173..."
  echo ""
  echo "Once you see the URL, copy it and run in another terminal:"
  echo "  ./scripts/tunnel.sh <url>"
  echo ""
  cloudflared tunnel --url http://localhost:5173
else
  TUNNEL_URL="$1"
  
  cat > .envrc.tunnel << EOF
# Tunnel configuration - auto-generated
# Source this after .envrc: source .envrc.tunnel

export SECURE_COOKIES=true
export FRONTEND_URL=$TUNNEL_URL
export BETTER_AUTH_URL=$TUNNEL_URL
export BETTER_AUTH_TRUSTED_ORIGINS=$TUNNEL_URL
export CORS_ORIGINS=$TUNNEL_URL
EOF

  echo "Created .envrc.tunnel with URL: $TUNNEL_URL"
  echo ""
  echo "Now run:"
  echo "  source .envrc && source .envrc.tunnel"
  echo "  bun run dev"
  echo ""
  echo "Share this URL with teammates: $TUNNEL_URL"
fi
