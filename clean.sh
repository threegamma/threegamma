#!/bin/bash

# Remove all node_modules directories
echo "Removing all node_modules directories..."
find . -name "node_modules" -type d -prune -exec rm -rf '{}' + 2>/dev/null

# Remove TypeScript build info files
echo "Removing tsbuildinfo files..."
find . -name "*.tsbuildinfo" -type f -delete 2>/dev/null

# Remove lock files
echo "Removing lock files..."
find . -name "pnpm-lock.yaml" -type f -delete 2>/dev/null

# Clean turbo cache
echo "Cleaning turbo cache..."
rm -rf .turbo

echo "Clean complete! Run 'bun install' to reinstall dependencies."
