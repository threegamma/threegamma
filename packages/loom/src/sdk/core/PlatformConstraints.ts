export const PLATFORM_CONSTRAINTS = `\
Games render as React components in a sandboxed iframe on mobile web. 1-8 players, turn-based or simultaneous phases.

Supported input: buttons/taps, text input, number input, select from options, drag-and-drop. 
Supported timing: countdown/elapsed timers, timed action windows, reaction targets. No continuous simulation.
Supported services: AI/LLM judging, persistent content (puzzles, question banks), word dictionaries, seeded randomness, sound/animation events, date (for daily games), image fetching, semantic embeddings.

Not supported: continuous physics (gravity, velocity, collisions), persistent server loops, real-time multiplayer sync, 3D graphics, video, custom audio files, external network requests or APIs at runtime, freehand drawing canvas, camera/microphone input.

All game content (questions, word lists, puzzles) is generated at build time or via LLM at match start — not fetched from external sources.`;
