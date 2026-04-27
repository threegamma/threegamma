# API Package

## Logging

**ALWAYS use logger instead of console** - Use `logger` from `@fifth-door/logger` for all logging. Never use `console.log`, `console.error`, `console.warn`, or `console.info`.

This rule applies to all backend packages: `api`, `background-jobs`, `simulation`, `scenario-agent`, `loom`, and any other server-side code.

The logger provides:
- File transports for persistent logs
- Context propagation through async operations via AsyncLocalStorage
- Structured metadata support
- Configurable log levels via `LOG_LEVEL` env variable

```typescript
import { logger } from "@fifth-door/logger";

logger.info("Processing request", { userId: 123 });
logger.error("Failed to connect", { error: err.message });
```

## Overview

This package contains the Hono-based API server with oRPC integration for type-safe client-server communication.

## Key Technologies

- **Hono** - Web framework for handling HTTP requests
- **oRPC** - Type-safe RPC framework for client-server communication
- **Kysely** - SQL query builder with TypeScript support
- **Awilix** - Dependency injection container

## Important Conventions

### Naming Convention: Always Use camelCase

**CRITICAL**: Use camelCase for everything in both Kysely queries and oRPC schemas. The database uses a camelCase plugin, so column names are automatically converted.

#### ✅ Correct (camelCase)

```typescript
// Kysely queries
.selectFrom('matches')
.innerJoin('gameVersions', 'matches.gameVersionId', 'gameVersions.id')
.select(['matches.gameVersionId', 'matches.playerCount'])

// Database inserts
.insertInto('matches')
.values({
  gameVersionId: input.gameVersionId,
  playerCount: input.playerCount
})

// Zod schemas
const MatchSchema = z.object({
  gameVersionId: z.string(),
  playerCount: z.number()
})
```

#### ❌ Wrong (snake_case)

```typescript
// Don't do this - will cause TypeScript errors
.select(['matches.game_version_id', 'matches.player_count'])
.values({
  game_version_id: input.gameVersionId,
  player_count: input.playerCount
})
```

### oRPC Router Structure

#### Basic Router Setup

```typescript
import { baseRouter } from "../context";
import { z } from "zod";

export const router = baseRouter.router({
  resourceName: baseRouter.router({
    list: baseRouter.output(Schema.array()).handler(async ({ context }) => {
      // Implementation
    }),

    getById: baseRouter
      .input(z.object({ id: z.string() }))
      .output(Schema.nullable())
      .handler(async ({ input, context }) => {
        // Implementation
      }),

    create: baseRouter
      .input(CreateSchema)
      .output(Schema)
      .handler(async ({ input, context }) => {
        // Implementation
      })
  })
});
```

#### Schema Definitions

**CRITICAL: All Zod schemas must be defined in `@fifth-door/schemas` package, not in router files.**

```typescript
// ✅ Import schemas from the schemas package
import { MATCH_SCHEMA, GAME_STATE_SCHEMA } from "@fifth-door/schemas";

// ❌ Never define schemas in router files
const LocalSchema = z.object({...});
```

### Kysely Query Patterns

#### Joins with camelCase

```typescript
const matches = await context.database
  .selectFrom("matches")
  .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
  .innerJoin("games", "gameVersions.gameId", "games.id")
  .select([
    "matches.id",
    "matches.gameVersionId",
    "matches.status",
    "games.title",
    "gameVersions.version"
  ])
  .execute();
```

#### Handling JSONB Fields

JSONB fields require special consideration since they can store any valid JSON value (objects, arrays, primitives, null).

**✅ Correct JSONB handling:**

```typescript
// In Zod schema - use z.unknown() since JSONB can be any JSON value
const MatchSchema = z.object({
  gameState: z.unknown().nullable() // Not z.record() - JSON can be arrays/primitives too
});

// In queries - let Kysely handle JSONB naturally
const matches = await db
  .selectFrom("matches")
  .select(["gameState"]) // Kysely auto-types this based on DB interface
  .execute();

// In return statements - no casting needed
return {
  gameState: match.gameState // Already properly typed by Kysely
};
```

**❌ Wrong JSONB handling:**

```typescript
// Don't restrict JSONB to objects only
gameState: z.record(z.string(), z.unknown()).nullable();

// Don't cast JSONB unnecessarily
gameState: match.gameState as Record<string, unknown> | null;
```

**Key JSONB insights:**

- JSONB can store objects, arrays, primitives, or null - not just objects
- Kysely with camelCase plugin automatically types JSONB fields correctly
- Use `z.unknown().nullable()` in Zod schemas for JSONB columns
- No manual type casting needed - trust Kysely's typing

## Project Structure

```
packages/api/
├── src/
│   ├── routers/
│   │   ├── index.ts      # Combined router exports
│   │   ├── game.ts       # Game-related endpoints
│   │   └── match.ts      # Match-related endpoints
│   ├── context.ts        # oRPC context with DI container
│   ├── container.ts      # Awilix DI configuration
│   └── index.ts          # Hono app setup
```

## Environment Variables

- `PORT` - Server port (default: 4444)
- `CORS_ORIGINS` - Comma-separated allowed origins
- Database connection vars (via shared config)

## Development Workflow

1. Create/modify router in `/src/routers/`
2. Export from `/src/routers/index.ts`
3. Update frontend API client imports
4. Test endpoints via frontend integration

## Common Patterns

### Error Handling

```typescript
.handler(async ({ input, context }) => {
  const result = await context.database
    .selectFrom('table')
    .where('id', '=', input.id)
    .executeTakeFirst()

  if (!result) return null
  return result
})
```

### Dependency Injection Access

```typescript
.handler(async ({ context }) => {
  // Access injected services
  const database = context.database
  const gameOrchestrator = context.gameOrchestrator
})
```

### Handling Joined Queries with Aliases

When using joins with column aliases, avoid `any` and use proper type extensions:

**✅ Correct approach:**

```typescript
const matches = await db
  .selectFrom("matches")
  .innerJoin("games", "matches.gameVersionId", "games.id")
  .select(["matches.id", "games.title as game.title", "games.slug as game.slug"])
  .execute();

// Transform results with proper typing
return matches.map((match) => {
  const result = match as typeof match & {
    "game.title": string;
    "game.slug": string;
  };

  return {
    id: result.id,
    game: {
      title: result["game.title"],
      slug: result["game.slug"]
    }
  };
});
```

**❌ Avoid using `any`:**

```typescript
// Don't do this
game: {
  title: (match as any)["game.title"],
  slug: (match as any)["game.slug"],
}
```

## Server-Sent Events (SSE) Pattern

For real-time updates, use oRPC async generators that yield events.
**CRITICAL**: Use the `signal` parameter to detect client disconnection and properly cleanup resources.

```typescript
// In router definition
matchUpdates: baseRouter
  .input(z.object({ matchId: z.string() }))
  .handler(async function* ({ input, context, signal }) {
    const { matchId } = input;

    const eventQueue: Array<unknown> = [];
    let unsubscribe: (() => void) | null = null;

    try {
      // Subscribe to events (e.g., Redis pub/sub)
      unsubscribe = await matchEventBroadcaster.subscribeToMatch(
        matchId,
        (event) => {
          eventQueue.push(event);
        },
      );

      // Send initial connection event
      yield {
        type: "connection",
        data: { status: "connected" },
        matchId,
        timestamp: new Date().toISOString(),
      };

      // Yield events as they come
      while (!signal?.aborted) {
        if (eventQueue.length > 0) {
          const event = eventQueue.shift();
          yield event;
        } else {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
    } finally {
      // Cleanup runs when client disconnects (signal.aborted becomes true)
      if (unsubscribe) {
        unsubscribe();
      }
    }
  }),
```

**Key Points:**

- Use `async function*` syntax for generator handlers
- **CRITICAL**: Include `signal` in destructured parameters and check `!signal?.aborted` in the while loop
- Queue events from async sources (Redis, etc.)
- Always clean up subscriptions in finally block
- Yield initial connection event for debugging
- Poll queue with small delay to avoid busy waiting

## Package Dependencies

### CRITICAL: Workspace Package Configuration

When adding a new workspace package as a dependency, you MUST:

1. **Add to package.json dependencies**:

```json
"dependencies": {
  "@fifth-door/new-package": "workspace:*"
}
```

2. **Run `bun install`** in the consuming package:

```bash
cd packages/consuming-package
bun install
```

3. **Configure the new package's package.json correctly**:

```json
{
  "name": "@fifth-door/new-package",
  "type": "module",
  "module": "src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  }
}
```

**❌ NEVER do this:**

- Don't run `bun run build` to fix import issues
- Don't point to `dist/` files in package.json
- Don't create complex tsconfig.json configurations

**✅ Always do this:**

- Use source file imports like other packages in the monorepo
- Run `bun install` after adding workspace dependencies
- Follow existing package.json patterns from sibling packages
