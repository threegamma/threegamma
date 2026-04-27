# @fifth-door/mcp-debug

MCP server for debugging Loom sessions. Supports both local and production databases.

## Setup

1. Install dependencies: `bun install`
2. Set environment variables (see below)
3. The server is configured in `.mcp.json` at the workspace root

## Environment Variables

| Variable | Description |
|----------|-------------|
| `LOCAL_DATABASE_URL` | Connection string for local database |
| `PROD_READ_REPLICA_URL` | Connection string for production read replica (from Render) |

Both are optional - the tools will only work for environments that have their URL configured.

## Tools

### Database Query Tools
All require an `env` parameter to specify which database to query.

| Tool | Description |
|------|-------------|
| `lookup_session` | Get session by public ID with metadata, linked game, status, errors |
| `get_session_messages` | Get full message history formatted as readable conversation |
| `lookup_match` | Get one match by ID (optional includeState) or list recent matches with limit, gameId, status filters |
| `get_match_results` | Get results for a match with optional limit and isBot filter |
| `get_match_snapshots` | Get intermediate game states for a match with optional limit and trigger filter |
| `get_game_code` | Get game files by version ID, session ID, or game ID |
| `search_sessions` | Find sessions by game ID, type, error state |

### Game Runtime Tools
Compile and run games from the database.

| Tool | Description |
|------|-------------|
| `compile_game` | Check if a game compiles (syntax/type errors) |
| `start_game_session` | Start an interactive game session |
| `observe_game_session` | View current game state for a player |
| `game_action` | Take an action in a game session |
| `game_input` | Submit an input value in a game session |
| `end_game_session` | End a game session |

## Usage Examples

**Database queries:**
- "Look up session abc123def0 from prod"
- "Show me the messages from session abc123def0 in production"
- "Look up match 999 from prod" / "Show the 5 most recent completed matches in prod"
- "Get match results for match 999" / "Get last 20 snapshots for match 999, trigger player_action only"
- "Get the game code for session abc123def0 from local"
- "Find sessions with errors in prod for game 789"

**Running games:**
- "Compile the game from session abc123def0 in prod"
- "Start a game session for session abc123def0 from prod"
- "Take action 'place' on 'cell-3-4' as player 1"
- "Observe the game state for player 2"

## Configuration

In `.mcp.json`:
```json
{
  "fifth-door-debug": {
    "command": "bun",
    "args": ["tsx", "packages/mcp-debug/src/index.ts"],
    "env": {
      "LOCAL_DATABASE_URL": "postgresql://conduit:conduit@localhost:65432/conduit",
      "PROD_READ_REPLICA_URL": "${PROD_READ_REPLICA_URL}"
    }
  }
}
```

The `${PROD_READ_REPLICA_URL}` syntax pulls from your shell environment. Set it in your shell profile or `.envrc`. Use the Render read replica connection string.
