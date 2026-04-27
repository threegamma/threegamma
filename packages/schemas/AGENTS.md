# Schemas Package

## Overview
This package contains all Zod schema definitions used across the Fifth Door project. All schemas must be defined here to ensure type safety and consistency across packages.

## Schema Conventions

### Naming
- **Schema constants**: Use `SCREAMING_SNAKE_CASE` format
- **Type exports**: Use `PascalCase` format matching the schema name

**✅ Correct naming:**
```typescript
export const SIGN_UP_SCHEMA = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type SignUp = z.infer<typeof SIGN_UP_SCHEMA>;
```

**❌ Wrong naming:**
```typescript
// Don't use camelCase for schema constants
export const signUpSchema = z.object({...});
export const SignUpSchema = z.object({...});
```

### File Organization
- One schema file per domain: `auth.ts`, `match.ts`, `games.ts`, etc.
- Export all schemas and types from each file
- Re-export everything from `src/index.ts` barrel file

### Schema Structure
- Always export both the schema and its inferred type
- Use descriptive validation messages
- Follow camelCase for field names to match database conventions
- **Use `.nullish()` instead of `.nullable().optional()`** for fields that can be null or undefined

**✅ Correct nullish usage:**
```typescript
// Use .nullish() for fields that can be null or undefined
image: z.string().nullish(),
description: z.string().nullish(),
```

**❌ Wrong approach:**
```typescript
// Don't chain .nullable().optional()
image: z.string().nullable().optional(),
description: z.string().nullable().optional(),
```

**Example schema file:**
```typescript
import { z } from "zod";

export const USER_SCHEMA = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email("Valid email is required"),
  emailVerified: z.boolean(),
  image: z.string().nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const CREATE_USER_SCHEMA = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
});

// Type exports
export type User = z.infer<typeof USER_SCHEMA>;
export type CreateUser = z.infer<typeof CREATE_USER_SCHEMA>;
```

### Usage in Other Packages
Import schemas from this package rather than defining them locally:

```typescript
// ✅ Correct - Import from schemas package
import { SIGN_UP_SCHEMA, USER_SCHEMA } from "@fifth-door/schemas";

// ❌ Wrong - Don't define schemas in other packages
const LocalUserSchema = z.object({...});
```

### CRITICAL: Extending Schemas - Never Use Inline Types or Casts

**When you need to add a new field to data that flows through the API:**

1. **ALWAYS add the field to the schema in this package FIRST**
2. **NEVER create inline types or use `as` casts in frontend code**
3. **NEVER create wrapper interfaces that extend `Record<string, unknown>`**

**❌ ABSOLUTELY FORBIDDEN - Inline types and casts:**
```typescript
// Frontend code - WRONG
interface GameStateWithEngine extends Record<string, unknown> {
  gameEngine?: "forge" | "canvas";
}

const engine = (gameState as GameStateWithEngine)?.gameEngine;
const engine = (gameState as any)?.gameEngine; // Even worse!
```

**✅ CORRECT - Extend the schema:**
```typescript
// In packages/schemas/src/gameState.ts - Add to the schema
export const GAME_STATE_SCHEMA = z.object({
  // ... existing fields
  gameEngine: z.enum(["forge", "canvas"]).optional(),
});

// Frontend code - No cast needed!
import type { GameState } from "@fifth-door/schemas";
const engine = gameState?.gameEngine; // Type-safe, no cast
```

**Why this matters:**
- Schemas define the contract between server and client
- Adding fields to schemas ensures validation at the API boundary
- Type safety flows automatically from schema to client
- No need for casts, inline types, or manual type assertions
- Changes to schema immediately propagate to all consumers

## Available Schema Categories

- `auth.ts` - Authentication and user management schemas
- `match.ts` - Game match and session schemas  
- `games.ts` - Game definition and metadata schemas
- `gameState.ts` - Game state and player data schemas
- `common.ts` - Shared utility schemas
- `flow.ts` - Game flow and logic schemas
- `action.ts` - Game action schemas
- And more...

All schemas are re-exported from the main index file for easy importing.