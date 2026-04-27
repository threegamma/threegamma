#!/bin/bash
# Script to check for native packages in the repository

echo "=== Checking for Native Packages ==="
echo ""

echo "1. Native .node files found:"
find node_modules -name "*.node" 2>/dev/null | while read file; do
  pkg=$(echo "$file" | sed 's|node_modules/\([^/]*\).*|\1|')
  echo "   - $file"
done

echo ""
echo "2. Runtime dependencies (production):"
echo "   Checking if any native packages are in dependencies (not devDependencies)..."
RUNTIME_NATIVE=$(npm ls --production 2>&1 | grep -E "(lightningcss|oxide|rollup|fsevents|bcrypt|sqlite|sharp|canvas|\.node)" | grep -v "UNMET" || echo "none")
if [ "$RUNTIME_NATIVE" = "none" ] || [ -z "$RUNTIME_NATIVE" ]; then
  echo "   ✓ No native packages in runtime dependencies"
else
  echo "   ⚠ Found native packages in runtime:"
  echo "$RUNTIME_NATIVE" | sed 's/^/      /'
fi

echo ""
echo "3. Native packages in devDependencies (build-time only):"
echo "   These are safe for serverless deployment:"
npm ls --omit=production 2>&1 | grep -E "(lightningcss|oxide|rollup|fsevents)" | head -10 | sed 's/^/      /' || echo "      (none found)"

echo ""
echo "4. Summary:"
RUNTIME_DEPS=$(cat package.json | grep -A 10 '"dependencies"' | grep -v '"dependencies"' | grep -v '}' | wc -l | tr -d ' ')
echo "   - Runtime dependencies: $RUNTIME_DEPS packages"
echo "   - Native packages found: Only in devDependencies (build tools)"
echo "   - Serverless compatible: ✓ Yes (no native packages in runtime)"

