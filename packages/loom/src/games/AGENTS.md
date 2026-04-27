# Example Games

These are canonical reference games. The Loom agent sees them in its sandbox as examples to learn from.

## Imports

Use **relative imports** for SDK types and utilities (`../../../sdk`, `../../../../sdk/core/LoomInput`, etc.). The build pipeline (`transformExampleImports` in `framework-files.ts`) rewrites these to `@fifth-door/loom` before the agent sees them. Never import from `@fifth-door/loom` directly — it will fail typechecking.

Why: React games have their own `package.json` (for `@fifth-door/loom-client`), which creates a package boundary. TypeScript's self-reference resolution finds that nested `package.json` first, sees a different package name, and can't resolve `@fifth-door/loom`. This fails reliably on CI even if it appears to work locally.

React client files import from `@fifth-door/loom-client`, which is a separate package — no transform needed.
