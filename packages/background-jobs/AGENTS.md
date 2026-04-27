# @fifth-door/background-jobs

Background job handlers for Fifth Door, orchestrated via Inngest.

## Key Functions

- **`executeLoomInferenceTurn`** - Runs a single Loom agent turn (LLM inference + tool execution) within a sandbox
- **`executeBotTurn`** - Executes automated bot moves in matches
- **`generateGameAssets`** - Generates game assets (cover images, in-game assets) via LLM
- **`serviceHeartbeat`** - Health check for the job service

## Development Guidelines

### Code Organization Rules

**CRITICAL: Import Statement Placement**
- ALL import statements MUST be at the top of the file, immediately after any file header comments
- NEVER place import statements in the middle of the file
- Group imports logically: Node.js built-ins, third-party packages, internal modules
- Use TypeScript `import type` for type-only imports to avoid runtime overhead

**Example - Correct:**
```typescript
// File header comments here
import type { z } from "zod";
import type { GameRepository } from "@fifth-door/db/repositories";

// All code follows...
export interface MyInterface {
  // interface definition
}
```

**Example - Incorrect:**
```typescript
export interface MyInterface {
  gameRepository?: import("@fifth-door/db/repositories").GameRepository; // ❌ Import in middle
}
```

### Critical Rules
- **NEVER modify files under `tmp/`** - These are temporary generation files
- **NEVER run dev servers** - User handles all server startup
- **ALWAYS use OpenAI client with OpenRouter** - Never Anthropic SDK directly
- **Use bun** (`bun install`, `bun run …`) per root `package.json` — not pnpm, npm, or yarn

### Error Handling
- Database operations use repository pattern with proper error propagation
- Agent can recover from tool failures and continue generation

### Job Orchestration
- Real-time progress tracking through Inngest job system
- Status updates persist to database for UI consumption
- Automatic game status transitions (generating -> draft -> failed)

## AI Integration Notes

**Model Configuration:**
- Primary: `anthropic/claude-sonnet-4` via OpenRouter
- Temperature: 0.3 for balanced creativity/consistency
- Max tokens: 64,000 for comprehensive generation
- Timeout: 120 seconds with retry logic

**Prompt Engineering:**
- System prompts use Handlebars templating for dynamic content
- Conversation preservation across agent turns
- Thinking tags for reasoning transparency
