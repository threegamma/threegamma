# @fifth-door/sandbox

E2B sandbox management for the Loom agent.

## Templates

Sandboxes are created from E2B templates:

| Environment | Template | Updated by |
|-------------|----------|------------|
| Production | `fifth-door/sandbox` | CI on merge to main |
| Development (shared) | `fifth-door/sandbox-dev` | CI on merge to main |
| Local override | `fifth-door/sandbox-dev-<name>` | Developer via `sandbox:local` |

- `src/dockerfiles/e2b.Dockerfile` defines the template image.
- `src/build-template.ts` uploads/builds the template in E2B.

## Local sandbox development

To iterate on sandbox config without affecting other developers:

```bash
bun run sandbox:local
```

This builds a personal E2B template (`fifth-door/sandbox-dev-<your-name>`) and sets `E2B_TEMPLATE` in `.envrc.local` so your dev server uses it.

To go back to the shared dev template:

```bash
bun run sandbox:shared
```

## Build template (manual)

Requires `E2B_API_KEY` in your environment.

```bash
bun run --filter @fifth-door/sandbox build-template
```

Builds and registers `fifth-door/sandbox-dev` unless `NODE_ENV=production` or `E2B_TEMPLATE` is set.
