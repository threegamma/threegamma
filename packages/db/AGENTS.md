# Database Package

## Overview
This package handles database operations using Kysely SQL query builder with PostgreSQL.

## Scripts
- `bun run codegen` - Generate TypeScript types from database schema
- `bun run migrate:latest` - Run all pending migrations
- `bun run migrate:up` - Run next migration
- `bun run migrate:down` - Rollback last migration
- `bun run migrate:list` - List migration status
- `bun run migrate:make <name>` - Create new migration file
- `bun run seed` - Run database seeds

## Migration Workflow

### For New Tables/Major Schema Changes
1. **Modify existing init migration**: Edit `/migrations/1753649979337_init.ts` directly
2. Run migration: `bun run migrate:latest`
3. Generate types: `bun run codegen`
4. **ALWAYS run typecheck after**: `bun run typecheck` from root to check all packages

### For Minor Schema Changes (Columns, Indexes)
1. Create migration: `bun run migrate:make change_description`
2. Edit the generated migration file in `/migrations/`
3. Run migration: `bun run migrate:latest`
4. Generate types: `bun run codegen`

### Backfill Migrations: Beware `updated_at` Triggers

Tables `games`, `game_versions`, `game_assets`, `matches`, `conversations`, and `jobs` have `BEFORE UPDATE` triggers that set `updated_at = NOW()` on every row update. Backfill migrations that UPDATE rows will silently reset all `updated_at` timestamps.

Wrap bulk updates with trigger disable/enable:
```typescript
await sql`ALTER TABLE your_table DISABLE TRIGGER update_your_table_updated_at`.execute(db);
// ... backfill updates ...
await sql`ALTER TABLE your_table ENABLE TRIGGER update_your_table_updated_at`.execute(db);
```

**Why modify init migration?**
- Keeps schema consolidated in one place during development
- Avoids having many small migration files for core tables
- Easier to understand complete database structure
- Only create separate migrations for incremental changes after initial deployment

## Seeding
- Seed files go in `/seeds/` directory
- Run seeds with `bun run seed`
- Seeds are numbered (001_games.ts, 002_versions.ts, etc.)

## Key Dependencies
- `kysely` - SQL query builder
- `kysely-codegen` - Type generation from schema
- `kysely-ctl` - Migration and seed management
- `pg` - PostgreSQL driver

## Database Schema
- `games` - Base game metadata
- `game_versions` - Versioned game source (Loom TypeScript) per game
- `game_assets` - Game assets (cards, decks, etc.) stored as JSONB

## Configuration
- Database config in `kysely.config.ts`
- Uses camelCase plugin for column naming
- Connection via environment variables

## Kysely camelCase Plugin

**CRITICAL**: This project uses Kysely's camelCase plugin that automatically converts between database snake_case and TypeScript camelCase:

### How it works:
- **Database columns**: `snake_case` (e.g., `match_id`, `player_type`, `created_at`)
- **TypeScript code**: `camelCase` (e.g., `matchId`, `playerType`, `createdAt`)
- **Automatic conversion**: Kysely handles the conversion transparently

### In practice:
```typescript
// ✅ Correct - Use camelCase in TypeScript
await db.selectFrom("matchPlayers")
  .select("playerType")
  .where("matchId", "=", matchId)
  .where("playerId", "=", playerId)

// ❌ Wrong - Don't use snake_case in TypeScript
await db.selectFrom("match_players")
  .select("player_type")
  .where("match_id", "=", matchId)
```

### Table name mapping:
- Database: `match_players` → TypeScript: `matchPlayers`
- Database: `game_versions` → TypeScript: `gameVersions`
- All column names follow the same pattern

**Remember**: Always use camelCase in your TypeScript code - Kysely will handle the database conversion.

## Repository Pattern & Type Safety

**Using Database Types**: Always use `Pick` and `Partial` with the actual database table types for repository methods to ensure type safety and consistency.

### Repository Update Methods:
```typescript
import type { Selectable } from "kysely";
import type { Jobs } from "../types";

// ✅ Correct - Use Pick from Selectable database type
async update(
  id: number,
  data: Partial<Pick<Selectable<Jobs>, 'externalId' | 'type' | 'status' | 'currentStep' | 'progress' | 'error' | 'completedAt' | 'result'>>,
  txn: KyselyDatabase = this.database,
) {
  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  // Only update fields that are provided
  if (data.status !== undefined) {
    updateData.status = data.status;
  }
  // ... etc for other fields

  return await txn.updateTable("jobs").set(updateData).where("id", "=", id).execute();
}

// ❌ Wrong - Manual type definition that can drift
async update(
  id: number,
  data: {
    status?: string;
    progress?: number;
    // ... manual types
  }
) {
  // Implementation
}
```

### Benefits:
- **Type Safety**: Ensures parameter types match database schema exactly
- **Maintainability**: TypeScript catches mismatches when schema changes
- **Consistency**: Uses same types that Kysely generates from database
- **Selective Updates**: Only updates fields that are explicitly provided (not `undefined`)

### Pattern for Conditional Updates:
```typescript
const updateData: Record<string, unknown> = {
  updatedAt: new Date(), // Always update timestamp
};

// Only include fields that are provided
if (data.fieldName !== undefined) {
  updateData.fieldName = data.fieldName;
}
```

This ensures you only update database columns for fields that are actually provided in the data parameter.

## PostgreSQL Enums

**Creating Enums in Migrations**: Use PostgreSQL enums for columns with a limited set of valid values to ensure type safety at the database level.

### Creating an Enum Type:
```typescript
import { type Kysely, sql } from 'kysely'

export async function up(db: Kysely<any>): Promise<void> {
  // Create the enum type first
  await db.schema
    .createType("your_enum_name")
    .asEnum(["value1", "value2", "value3"])
    .execute();

  // Use the enum in a column (note the sql template literal)
  await db.schema
    .alterTable("your_table")
    .addColumn("your_column", sql`your_enum_name`, (col) => 
      col.notNull().defaultTo("value1")
    )
    .execute();
}
```

### Dropping Enums:
```typescript
export async function down(db: Kysely<any>): Promise<void> {
  // Drop the column first
  await db.schema
    .alterTable("your_table")
    .dropColumn("your_column")
    .execute();

  // Then drop the enum type
  await sql`DROP TYPE IF EXISTS your_enum_name`.execute(db);
}
```

### Key Points:
- **Use `sql` template literals** when referencing enum types in columns: `sql\`enum_name\``
- **Create enum before using it** in the same migration
- **Drop columns before dropping enum** in down migration
- **Import `sql` from kysely** at the top of your migration file

### Example - Game Engine Types:
```typescript
// Create enum for game engine types
await db.schema
  .createType("game_engine_type")
  .asEnum(["forge"])
  .execute();

// Use in game_versions table
await db.schema
  .alterTable("game_versions")
  .addColumn("engine", sql`game_engine_type`, (col) => 
    col.notNull().defaultTo("forge")
  )
  .execute();
```

## TypeScript Configuration

**`any` Type Usage**: This package has special Biome configuration to allow `any` types in specific directories:

- **Seeds** (`/seeds/*`): `Kysely<any>` is allowed for generic database operations
- **Migrations** (`/migrations/*`): `any` types are allowed for schema operations  
- **All other files**: Must follow strict TypeScript rules - no `any` types allowed

This configuration is in the root `biome.json`:
```json
{
  "overrides": [
    {
      "includes": ["packages/db/migrations/**/*", "packages/db/seeds/**/*"],
      "linter": {
        "rules": {
          "suspicious": {
            "noExplicitAny": "off"
          }
        }
      }
    }
  ]
}
```

## Critical: Database reset after game code changes

**IMPORTANT**: After changing seeded games, migrations that reshape JSONB match state, or anything that makes existing `matches` rows incompatible with current game logic, reset local DB:

```bash
bun run migrate:reset
```

**Why this is required:**
- Match state is stored as JSONB and is coupled to the compiled game behavior
- Old rows may not deserialize or may drive invalid transitions after code changes

**When to reset:**
- ✅ After editing seed data or `game_versions.code` used by seeded matches
- ✅ After changing game logic, state shape, phases, or events in ways that invalidate stored state
- ✅ When debugging unexpected runtime behavior against stale local data

**The reset command:**
- Drops all tables
- Recreates schema from migrations
- Runs all seeds to restore sample data
