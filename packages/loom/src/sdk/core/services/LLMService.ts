import type { ZodType } from "zod";

/**
 * Model capability tier for LLM calls.
 *
 * - `smart` - Complex reasoning, creative evaluation, nuanced judgment
 * - `balanced` - Good quality for most tasks
 * - `fast` - Simple tasks, low latency, high volume
 */
export type LLMTier = "smart" | "balanced" | "fast";

/**
 * LLM service for AI-powered game mechanics.
 *
 * **When to use LLM:**
 * - Judging creative submissions (word combinations and morphology, drawing games)
 * - Validating open-ended answers (trivia with typo tolerance)
 * - Generating dynamic content (story continuations, prompts)
 * - Evaluating subjective quality (humor, creativity, relevance)
 *
 * **When NOT to use LLM:**
 * - Deterministic logic (card matching, score calculation)
 * - Simple string comparison (use code)
 * - High-frequency operations (adds latency)
 *
 * **Type-safe pattern:**
 * 1. Define schema as a const variable
 * 2. Extract the type with `z.infer<typeof schema>`
 * 3. Provide the type at the call site
 *
 * ```typescript
 * import { z } from "@fifth-door/loom";
 *
 * // 1. Define schema as const (enables type extraction)
 * const judgeGuessSchema = z.object({
 *   isCorrect: z.boolean(),
 *   reason: z.string().optional(),
 * });
 *
 * // 2. Extract type for use at call sites
 * type JudgeGuessResult = z.infer<typeof judgeGuessSchema>;
 *
 * // In manifest.llm.calls - reference the schema
 * llm: {
 *   calls: {
 *     judgeGuess: {
 *       description: "Judge if guess matches secret word",
 *       progressMessage: "Judging your answer...",
 *       prompt: `Secret: {{secretWord}}\nGuess: {{guess}}\n\nDoes it match?`,
 *       schema: judgeGuessSchema,
 *       tier: "fast",
 *     },
 *   },
 * }
 *
 * // 3. In phase - provide type at call site
 * const result = await services.llm.call<JudgeGuessResult>("judgeGuess", {
 *   secretWord: state.secretWord,
 *   guess: playerGuess,
 * });
 * if (result.isCorrect) { ... }  // ✓ fully typed
 * ```
 */
export interface LLMService {
  /**
   * Execute an LLM call defined in the game config.
   *
   * Provide the expected return type as a type parameter. Define the type
   * using `z.infer<typeof yourSchema>` from the schema in your manifest.
   *
   * @typeParam T - The expected return type (use z.infer<typeof schema>)
   * @param callId - ID of the LLM call from config.llm
   * @param context - Variables to interpolate into the prompt template
   */
  call<T>(callId: string, context: Record<string, unknown>): Promise<T>;
}

// ============================================================================
// Manifest Types
// ============================================================================

/**
 * LLM call configuration.
 */
export interface LLMCallConfig {
  /** Human-readable description of what this call does (for game creators) */
  description: string;

  /**
   * Message shown to players while the LLM processes their action.
   *
   * Use friendly, present-tense language that tells players what's happening:
   * - "Judging your answer..."
   * - "Checking your word..."
   * - "Picking a word..."
   * - "Generating your question..."
   *
   * If not provided, players see a generic "Processing..." message.
   */
  progressMessage?: string;

  /**
   * Prompt template with {{variable}} placeholders.
   * Variables are interpolated from the context passed to llm.call().
   *
   * **Interpolation rules:**
   * - `{{name}}` → replaced with string value
   * - `{{obj}}` → replaced with JSON.stringify(obj, null, 2)
   * - Arrays and objects become formatted JSON in the prompt
   *
   * No handlebars helpers ({{#each}}, {{#if}}) - just simple variable replacement.
   */
  prompt: string;

  /** Zod schema for validating and parsing the LLM response */
  schema: ZodType;

  /**
   * Model capability tier.
   *
   * - `smart` - Complex reasoning, creative evaluation
   * - `balanced` - Good quality, reasonable cost
   * - `fast` - Simple tasks, low latency
   */
  tier: LLMTier;

  /** Temperature for response randomness (0.0 - 1.0) */
  temperature?: number;

  /**
   * Automatic entropy injection for reducing LLM output bias.
   *
   * When configured, the LLM service automatically samples and injects
   * entropy sources into the prompt before the call. This improves variety
   * in generated content without manual wiring in phase code.
   *
   * @example
   * ```typescript
   * entropy: {
   *   demonstrations: { pool: "category-structures", count: 4 }
   * }
   * ```
   */
  entropy?: EntropyConfig;
}

// ============================================================================
// Entropy Configuration
// ============================================================================

/**
 * Entropy injection configuration for reducing LLM output bias.
 *
 * Entropy sources are automatically sampled and injected into the prompt
 * template before the LLM call. This provides variety without manual
 * wiring in phase code.
 */
export interface EntropyConfig {
  /**
   * Demonstration entropy for structural variety.
   *
   * Demonstrations are example outputs that show the LLM different structural
   * patterns to follow. Unlike topic entropy (which varies *what* the LLM
   * talks about), demonstrations vary *how* the LLM structures its output.
   *
   * @example
   * ```typescript
   * demonstrations: {
   *   pool: "category-structures",  // Pool ID from manifest.llm.demonstrations
   *   count: 4,                     // Sample 4 random examples
   *   variable: "examples",         // Inject as {{examples}} (default)
   * }
   * ```
   */
  demonstrations?: DemonstrationEntropyConfig;
}

/**
 * Configuration for demonstration-based entropy injection.
 */
export interface DemonstrationEntropyConfig {
  /**
   * Pool ID referencing a demonstration pool in the manifest.
   * Must match a key in `manifest.llm.demonstrations`.
   */
  pool: string;

  /**
   * Number of demonstrations to randomly sample from the pool.
   * Sampled demonstrations are shuffled each call for variety.
   */
  count: number;

  /**
   * Variable name to inject into the prompt template.
   * @default "demonstrations"
   *
   * @example With `variable: "examples"`, use `{{examples}}` in your prompt.
   */
  variable?: string;

  /**
   * Format string for each demonstration.
   * Use `{demo}` as a placeholder for the demonstration text.
   * @default "- {demo}"
   *
   * @example `format: "Example: {demo}"` produces "Example: ..."
   */
  format?: string;
}

/**
 * Definition of a demonstration pool.
 */
export interface DemonstrationPool {
  /**
   * Human-readable description of what this pool contains.
   * Helps creators and agents understand the pool's purpose.
   */
  description?: string;

  /**
   * Array of demonstration strings.
   * Each string is a complete example that can be injected into prompts.
   */
  items: string[];
}

// ============================================================================
// LLM Manifest
// ============================================================================

/**
 * LLM manifest declaring AI-powered game mechanics.
 *
 * Used for:
 * - Defining prompt templates with context variables
 * - Specifying response schemas for type-safe parsing
 * - Declaring demonstration pools for entropy injection
 * - Creator UI to view/edit prompts and demonstrations
 *
 * Each call is referenced by ID in phase code via services.llm.call(id, context).
 */
export interface LLMManifest {
  /** LLM call configurations keyed by call ID */
  calls: Record<string, LLMCallConfig>;

  /**
   * Demonstration pools for structural entropy injection.
   *
   * Demonstrations are example outputs that show the LLM different structural
   * patterns to follow. Pools are referenced by ID in `entropy.demonstrations.pool`.
   *
   * @example
   * ```typescript
   * demonstrations: {
   *   "category-structures": {
   *     description: "Connections category examples for variety",
   *     items: [
   *       '"CAT BREEDS": SIAMESE, RAGDOLL, SPHINX, PERSIAN',
   *       '"_____ BALL": BEACH, BASKET, FOOT, SNOW',
   *       '"They have shells": TACO, TURTLE, LOBSTER, PISTACHIO',
   *     ]
   *   }
   * }
   * ```
   */
  demonstrations?: Record<string, DemonstrationPool>;
}
