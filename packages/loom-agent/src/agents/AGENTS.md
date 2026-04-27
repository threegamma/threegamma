# Agents

Game generation agents. The factory in `index.ts` routes by name.

## `default/` — Production agent

`AiAgent` in `default/ai.ts`. Single-agent loop: system prompt + tools + multi-turn execution. Used for all sessions unless overridden.

## `orchestrated/` — Experimental PM + Engineer pipeline

Activated via `LOOM_AGENT=orchestrated` env var (or `EVAL_AGENT=orchestrated` for evals). See `orchestrated/AGENTS.md` for detailed architecture and TODOs.

PM is the user-facing orchestrator. It always runs first, classifies user intent (conversation / new game / edit), and dispatches targeted tasks to the engineer. Handles both initial generation and edits to existing games.
