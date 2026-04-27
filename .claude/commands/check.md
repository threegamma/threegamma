# Check

Run these commands in order and fix all issues and the current working code ready for CI.

1. bun run typecheck
2. bun run test
3. bun run check

## Common TypeScript Issues & Solutions

### Missing Dependencies

**Error**: `Cannot find module '@fifth-door/package-name'`
**Solution**: Add the dependency to package.json and install

1. Edit `packages/package-name/package.json` to add:
   ```json
   "@fifth-door/dependency-name": "workspace:*"
   ```
2. Install dependencies:
   ```bash
   bun install
   ```

### Test Files Using Outdated Interfaces

**Error**: `Property 'oldProperty' does not exist on type 'CurrentType'`
**Solution**:

1. Check current interface definition in `src/tools/types.ts`
2. Update test mocks to match current interface
3. Rewrite test assertions to use correct properties
4. Don't disable tests - fix them to match the actual API

### Schema Validation with Dynamic Types

**Error**: `'gameRules' is of type 'unknown'`
**Solution**: Use schema parsing instead of type assertions

```typescript
// Bad
const gameRules = gameRulesLua as any;

// Good
const validationResult = SCHEMA.safeParse(gameRulesLua);
if (validationResult.success) {
  const gameRules = validationResult.data; // Properly typed
}
```

### File Rename Impact

**Error**: Import errors after renaming files
**Solution**:

1. Update the file export in the directory's `index.ts`
2. Find and update all imports using grep/global search
3. Update test files that import the renamed file
4. Check for any tools registry references
