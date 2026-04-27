export const PLATFORM_CAPABILITIES = `**Game structure:**
- 1-8 players, turn-based (sequential or simultaneous turns)
- Solo or multiplayer with per-player stats display
- Standard or daily play styles
- Competitive, high-score, low-score, or win/loss leaderboard modes

**Content & AI:**
- Structured game data supplied by the game creator — anything that behaves like a database table: question banks, puzzle definitions, word lists, level configurations, card definitions, power-up stats, enchantment effects, enemy types, item catalogs. Loaded by key or date. Use for any data the creator would want to manage independently from code.
- Per-player persistent data — stats, high scores, progress, preferences, saved state that persists across game sessions
- AI-powered mechanics: judging answers, generating dynamic content, creative evaluation — use when variety matters or for subjective evaluation
- Built-in dictionary: word validation, random words, anagram finding, pattern matching
- Topic diversity system for injecting variety into AI-generated content
- Semantic similarity measurement for hot/cold mechanics, synonym matching, deduplication

**Interaction:**
- Tap, drag-and-drop, swipe gestures, and keyboard input (alphabetic, numeric, custom layouts)
- Multi-select with confirm, grid cell taps, option selection, drag-to-reorder
- Timers (countdown, elapsed, timed windows) and timed spawning targets for reaction games
- Tutorial hint system with spotlight overlays

**Feedback:**
- Toast notifications (success, error, info) for transient messages
- Element animations (shake, pulse, bounce) for attention effects
- Sound effects from a built-in library (card sounds, quiz sounds, board game sounds, point sounds, game-end sounds)
- Match logs for recording game events (used by AI bots for decision-making)

**Display:**
- Per-player display with stats (primary stat, secondary stats) and active turn indicator
- Header area for global game state (timers, scores, meters)
- Mobile-first viewport — game canvas fills the screen below the header

**Assets:**
- Custom AI-generated images for game pieces, characters, backgrounds
- Standard prefab sets: playing cards, dice, letter tiles
- Dynamic photos for picture-based games (deterministic by seed for daily games)
- Seeded randomness for reproducible game sessions`;

export const PLATFORM_CONSTRAINTS = `- Turn-based only — no continuous physics, gravity, velocity, or collision detection
- No persistent server-side game loops — server runs only in response to player actions
- No multiplayer real-time sync — no simultaneous frame updates across players
- No 3D graphics, video, or custom audio files
- Mobile viewport only — design for phone screens
- Supported timing: countdown/elapsed timers, timed windows, reaction-based spawn rates — these enable time-pressure games but not continuous simulation
- The platform handles game-over screens automatically — do not spec post-game overlays, results screens, or play-again buttons
- Only use capabilities listed above. Do not add features not on the list — no social sharing, no clipboard export, no dark mode variants, no custom modal/overlay UIs beyond what's described`;
