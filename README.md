# Conduit

[![CI](https://github.com/fifthdoor/conduit/actions/workflows/ci.yml/badge.svg)](https://github.com/fifthdoor/conduit/actions/workflows/ci.yml)

AI-powered multiplayer game generation platform that transforms natural language descriptions into fully playable games using the Loom SDK (TypeScript game framework).

**For the complete vision and strategic direction of this prototype, see [`docs/STRATEGY.md`](docs/STRATEGY.md).**

![Conduit Screenshot](docs/screenshot.png)

## Prerequisites

- **Node.js 22+** - Install via [fnm](https://github.com/Schniz/fnm) or [nvm](https://github.com/nvm-sh/nvm)
- **Bun** - `curl -fsSL https://bun.sh/install | bash`
- **Deno 2.x** - `curl -fsSL https://deno.land/install.sh | sh`
- **Docker** - For infrastructure services (Redis, Postgres, Inngest)

## Quick Start

1. **Setup:**

   ```bash
   git clone git@github.com:fifthdoor/conduit.git
   cd conduit
   bun install
   ```

2. **Start infrastructure and development:**

   ```bash
   bun run dev:infra
   bun run dev
   ```

3. **Open:**
   - Frontend: https://localhost:5173
   - Inngest: http://localhost:8288

## Project Structure

```
conduit/
├── packages/
│   ├── api/                 # Hono API server with oRPC for game orchestration
│   ├── web/                 # React frontend with automatic game UI generation
│   ├── background-jobs/     # Inngest-powered LLM game generation pipeline
│   ├── db/                  # PostgreSQL schemas, Kysely ORM, Better Auth
│   ├── loom/                # Loom SDK - TypeScript game framework
│   ├── loom-renderer/       # React renderer for Loom games
│   ├── deno-worker/         # Deno sidecar for sandboxed game execution
│   ├── simulation/          # Game simulation and orchestration layer
│   ├── agent/               # Base agent framework for multi-agent systems
│   ├── inference/           # LLM inference abstraction (Anthropic/OpenRouter)
│   ├── prompts/             # Handlebars prompt templates for LLM interactions
│   ├── schemas/             # Shared Zod schemas across packages
│   └── evals/               # Agentic evaluation framework for game testing
├── docker/
│   └── s6-services/         # s6-overlay service definitions for multi-process container
├── docs/                    # Architecture and strategy documentation
└── tmp/                     # Generated game artifacts during development
```

## Development Commands

```bash
# Development
bun run dev               # Start API, web, and Deno worker via Turbo
bun run dev:infra         # Start infrastructure (Redis, Postgres, Inngest)

# Code quality
bun run check             # Run Biome formatter and linter
bun run format            # Format code with Biome
bun run typecheck         # TypeScript type checking (all packages in parallel)

# Database
bun run migrate:latest    # Run database migrations
bun run migrate:reset     # Reset database and re-run migrations with seeds
bun run codegen           # Generate TypeScript types from database schema

# Testing
bun run test              # Run all tests in parallel
```

## Architecture Overview

### Development Setup

The development environment runs services natively with infrastructure in Docker:

- **`bun run dev:infra`** - Starts infrastructure (Redis, Postgres, Inngest) in Docker
- **`bun run dev`** - Starts API, web, and Deno worker natively via Turbo

Services run natively with hot reload for faster iteration. Infrastructure runs in Docker for consistency.

### Core Services

- **API** (4444): Hono server with oRPC, WebSocket game orchestration, Better Auth
- **Deno Worker**: Sandboxed game execution sidecar (Unix socket IPC)
- **Web** (5173): React + TanStack Router, Loom game renderer
- **Jobs** (4445): Inngest background jobs for LLM game generation
- **Inngest** (8288): Job orchestration dashboard
- **PostgreSQL**: Game storage, user auth, match state persistence
- **Redis**: Real-time game state, session management, pub/sub for multiplayer

### Deno Sidecar Architecture

Game execution runs in a separate Deno process with locked-down permissions:

```
Node.js API
  └── DenoPoolManager
        └── Unix Socket Client (/tmp/loom-deno-worker-{PORT}.sock)

Deno Sidecar (--allow-read=/tmp/loom-games --allow-write=/tmp --no-prompt)
  └── Socket Server
        └── Game Executor
```

Socket file naming includes the PORT to allow multiple work trees to run simultaneously without clashing.

- **No network access** - Games cannot make HTTP requests
- **No env access** - Games cannot read secrets
- **Limited file access** - Only game bundles directory
- **Service proxy** - LLM, content, and event services proxied through socket

### Game Generation Pipeline

1. **Rulebook Generation**: Natural language → structured game rules
2. **Code Generation**: Loom agent generates TypeScript game code
3. **Compilation**: TypeScript → bundled game module
4. **Multi-Agent Testing**: Automated agents validate game logic
5. **UI Rendering**: Game state → React component tree via Loom renderer

### Key Technologies

- **Loom SDK**: TypeScript game framework with phases, components, and services
- **Deno**: Secure runtime for sandboxed game execution
- **s6-overlay**: Process supervisor for multi-service Docker container
- **LLM Integration**: Claude via Anthropic SDK
- **Observability**: Braintrust for LLM tracing and evaluation
- **Type Safety**: Full TypeScript with Zod runtime validation

## Mobile Emulator Testing

To test on Android/iOS emulators alongside your browser:

**1. Add mobile origins to `.envrc.local`:**

```bash
# Append Android emulator origins to existing values
export BETTER_AUTH_TRUSTED_ORIGINS=...,http://10.0.2.2:5173,http://10.0.2.2:4444
export CORS_ORIGINS=...,http://10.0.2.2:5173
```

**2. Start the mobile-compatible dev server:**

```bash
bun run dev:mobile
```

**3. Access URLs by platform:**

| Platform         | URL                     | Notes                           |
| ---------------- | ----------------------- | ------------------------------- |
| Mac Browser      | `http://localhost:5173` | Use `bun run dev` for HTTPS     |
| Android Emulator | `http://10.0.2.2:5173`  | Special emulator loopback IP    |
| iOS Simulator    | `http://localhost:5173` | Shares Mac's network stack      |

## Troubleshooting

```bash
# Reset infrastructure
docker compose down -v && docker compose up -d redis postgres inngest
bun run migrate:reset
bun run codegen

# Clear generated artifacts
rm -rf tmp/* packages/background-jobs/tmp/*

# Port conflicts
lsof -i :4444  # API
lsof -i :5173  # Frontend
lsof -i :4445  # Jobs
lsof -i :8288  # Inngest

# Fix TypeScript issues
bun run typecheck
bun run check     # Auto-fix formatting/linting
```

## Environment Variables

Environment variables are stored in 1Password. Copy `.envrc.secrets` from the Fifth Door vault to set up your local environment.

## Contributing

1. **Code Quality**: Use Biome for formatting/linting (`bun run check`)
2. **Type Safety**: No `any` types - use proper TypeScript types
3. **Testing**: Run `bun run typecheck` before committing
4. **Architecture**: Follow package-specific `CLAUDE.md` guidelines
5. **Performance**: Leverage Turbo's parallel execution in `turbo.json`
6. **Observability**: Add Braintrust spans for LLM operations

For detailed patterns and conventions, see the `CLAUDE.md` files in each package directory.

