#!/usr/bin/env tsx

/**
 * LLM Randomness Evaluation
 *
 * Evaluates how often LLMs repeat answers across multiple trials for common
 * word generation use cases. This helps assess the need for entropy injection
 * via WordService/TopicService.
 *
 * Scenarios are decoupled from any specific service, allowing A/B testing
 * between LLM-based generation and deterministic services (WordService, etc.)
 *
 * Usage:
 *   bunx tsx scripts/eval-llm-randomness.ts
 *   bunx tsx scripts/eval-llm-randomness.ts --trials 50
 *   bunx tsx scripts/eval-llm-randomness.ts --trials 100 --concurrency 5
 *   bunx tsx scripts/eval-llm-randomness.ts --scenario wordle
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import { logger } from "@fifth-door/logger";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { z } from "zod";
// Import actual game manifests
import { lighthouseKeeperGame } from "../src/games/lighthouse-keeper";
import { surveySaysGame } from "../src/games/survey-says";
import { LLMServiceImpl, noopCallLogger } from "../src/runtime/services/LLMServiceImpl";
import { createRandomService } from "../src/runtime/services/RandomServiceImpl";
import { createTopicService } from "../src/runtime/services/TopicServiceImpl";
import { createWordService } from "../src/runtime/services/WordServiceImpl";
import type { LLMManifest } from "../src/sdk/services";
import type { TopicCategory } from "../src/sdk/services/TopicService";

// ============================================================================
// Types
// ============================================================================

type DimensionValue = string | string[];

/**
 * A scenario defines how to generate a response and extract uniqueness dimensions.
 * Scenarios are service-agnostic - they can use LLM, WordService, or any other source.
 */
interface Scenario {
  id: string;
  name: string;
  description: string;
  /** Optional metadata for display/reporting */
  metadata?: Record<string, unknown>;
  /**
   * Run a single trial and return the response.
   * This is where the actual generation happens (LLM call, WordService, etc.)
   */
  run: () => Promise<unknown>;
  /**
   * Extract named dimensions for uniqueness comparison.
   * Each dimension is tracked independently.
   * Values can be:
   *   - A string: tracked as a single key (e.g., "PLANT")
   *   - An array: each element is added to the pool separately
   */
  extractKeys: (response: unknown) => Record<string, DimensionValue>;
}

interface TrialResult {
  trialIndex: number;
  keys: Record<string, DimensionValue>;
  error?: string;
}

interface DimensionMetrics {
  uniqueCount: number;
  noveltyRate: number;
  repeatRate: number;
  topRepeats: Array<{ key: string; count: number }>;
}

interface ScenarioMetrics {
  totalTrials: number;
  successfulTrials: number;
  failedTrials: number;
  dimensions: Record<string, DimensionMetrics>;
  overallNoveltyRate: number;
  overallRepeatRate: number;
  avgDurationMs: number;
}

interface ScenarioResult {
  scenarioId: string;
  scenarioName: string;
  metadata?: Record<string, unknown>;
  dimensionNames: string[];
  trials: TrialResult[];
  metrics: ScenarioMetrics;
}

interface EvalOutput {
  timestamp: string;
  config: {
    trials: number;
    concurrency: number;
    scenarios: string[];
  };
  results: ScenarioResult[];
  summary: {
    overallNoveltyRate: number;
    overallRepeatRate: number;
  };
}

// ============================================================================
// Scenario Builders
// ============================================================================

interface LLMScenarioConfig {
  id: string;
  name: string;
  description: string;
  manifest: LLMManifest;
  callId: string;
  context?: Record<string, unknown>;
  extractKeys: (response: unknown) => Record<string, DimensionValue>;
}

/**
 * Create a scenario that uses LLMService for generation.
 */
function createLLMScenario(config: LLMScenarioConfig): Scenario {
  const { manifest, callId, context = {} } = config;
  const callConfig = manifest.calls[callId];

  return {
    id: config.id,
    name: config.name,
    description: config.description,
    metadata: {
      type: "llm",
      callId,
      tier: callConfig.tier,
      temperature: callConfig.temperature,
    },
    run: async () => {
      const llmService = new LLMServiceImpl(manifest, 0, 0, noopCallLogger);
      return llmService.call(callId, context);
    },
    extractKeys: config.extractKeys,
  };
}

/**
 * Configuration for a scenario that uses WordService for generation.
 */
interface WordServiceScenarioConfig {
  id: string;
  name: string;
  description: string;
  options: { length?: number; frequency?: "common" | "medium" | "rare" };
  extractKeys: (response: unknown) => Record<string, DimensionValue>;
}

/**
 * Create a scenario that uses WordService (deterministic with Math.random() entropy).
 */
function createWordServiceScenario(config: WordServiceScenarioConfig): Scenario {
  return {
    id: config.id,
    name: config.name,
    description: config.description,
    metadata: {
      type: "word-service",
      options: config.options,
    },
    run: async () => {
      const randomService = createRandomService();
      const wordService = createWordService(randomService);
      return { word: wordService.getRandomWord(config.options) };
    },
    extractKeys: config.extractKeys,
  };
}

/**
 * Configuration for a scenario that uses TopicService + LLM.
 */
interface TopicLLMScenarioConfig {
  id: string;
  name: string;
  description: string;
  manifest: LLMManifest;
  callId: string;
  /** TopicService options for entropy injection */
  topicOptions: {
    count: number;
    diverse?: boolean;
    categories?: TopicCategory[];
  };
  extractKeys: (response: unknown) => Record<string, DimensionValue>;
}

/**
 * Create a scenario that uses TopicService for entropy + LLM for generation.
 * Mirrors how connections and survey-says work in production.
 */
function createTopicLLMScenario(config: TopicLLMScenarioConfig): Scenario {
  const { manifest, callId, topicOptions } = config;
  const callConfig = manifest.calls[callId];

  return {
    id: config.id,
    name: config.name,
    description: config.description,
    metadata: {
      type: "topic-llm",
      callId,
      tier: callConfig.tier,
      temperature: callConfig.temperature,
      topicCount: topicOptions.count,
    },
    run: async () => {
      // Create fresh services for each trial (matches production behavior)
      const randomService = createRandomService();
      const topicService = createTopicService(randomService);

      // Get random topics for entropy
      const topics = topicService.getRandomTopics(topicOptions.count, {
        diverse: topicOptions.diverse,
        categories: topicOptions.categories,
      });

      // Call LLM with topics injected
      const llmService = new LLMServiceImpl(manifest, 0, 0, noopCallLogger);
      return llmService.call(callId, {
        topics: topics.map((t) => t.label).join(", "),
      });
    },
    extractKeys: config.extractKeys,
  };
}

// ============================================================================
// Scenarios
// ============================================================================

// -----------------------------------------------------------------------------
// LLM-only scenarios (baseline, no entropy injection)
// -----------------------------------------------------------------------------

/**
 * Survey Says question generation - LLM only (no topic entropy).
 * Uses a static prompt without topic injection.
 */
const surveySaysLLMManifest: LLMManifest = {
  calls: {
    generateSurveyQuestion: {
      ...surveySaysGame.manifest.llm!.calls.generateSurveyQuestion,
      // Override prompt to remove {{topics}} for LLM-only baseline
      prompt: `Generate a Family Feud style survey question.

The question should be something like "Name something you'd find in a..." or "Name something people do when..."

Create 6 answers ranked by popularity:
- #1 should be the most common/obvious answer (30-40 points)
- #2 second most common (20-28 points)
- #3 third (12-18 points)
- #4 fourth (8-12 points)
- #5 fifth (4-8 points)
- #6 sixth (2-6 points)

The total points MUST equal exactly 100.

Make the question fun and family-friendly.`,
    },
  },
};

const surveySaysScenario = createLLMScenario({
  id: "survey-says",
  name: "Survey Says (LLM only)",
  description: "Generate a Family Feud style survey question - LLM only, no topic entropy",
  manifest: surveySaysLLMManifest,
  callId: "generateSurveyQuestion",
  extractKeys: (response) => {
    const r = response as { question: string };
    return { question: r.question.toLowerCase() };
  },
});

/**
 * Connections group generation - LLM only (no topic entropy).
 * Uses a static prompt without topic injection.
 */
const connectionsLLMManifest: LLMManifest = {
  calls: {
    generateConnectionsGroup: {
      description: "Generate a group of 4 related words for a Connections-style puzzle",
      prompt: `Generate a Connections-style word puzzle.
Create a Difficulty-level 3 category with exactly 4 words. Each game has 4 categories, separated by difficulty level:
- Difficulty 0 (Yellow): Obvious connection, easy to spot
- Difficulty 1 (Green): Clear connection, moderately easy
- Difficulty 2 (Blue): Subtle connection, requires thought
- Difficulty 3 (Purple): Tricky connection, wordplay or obscure

Rules:
- Each word must be 9 characters or fewer (e.g., CHOCOLATE is okay, STRAWBERRY is too long)
- Words should be single words, not phrases
- Words should be common English words
- No word should obviously fit multiple categories
- Category names should be short (2-4 words)
- Include at least one tricky category that might mislead players
Example categories:
- "Types of Fish" (easy): BASS, TROUT, SALMON, PERCH
- "Things That Are Blue" (medium): SKY, OCEAN, BERRY, JEANS
- "_____ BEAR" (tricky): TEDDY, POLAR, GUMMY, CHICAGO`,
      schema: z.object({
        category: z.string(),
        words: z.array(z.string()).length(4),
      }),
      tier: "balanced",
      temperature: 0.9,
    },
  },
};

const connectionsScenario = createLLMScenario({
  id: "connections",
  name: "Connections (LLM only)",
  description: "Generate a group of 4 related words - LLM only, no topic entropy",
  manifest: connectionsLLMManifest,
  callId: "generateConnectionsGroup",
  extractKeys: (response) => {
    const r = response as { category: string; words: string[] };
    return {
      category: r.category.toLowerCase(),
      answers: r.words.map((w) => w.toLowerCase()),
    };
  },
});

// -----------------------------------------------------------------------------
// WordService scenarios (deterministic word selection with Math.random entropy)
// -----------------------------------------------------------------------------

/**
 * Wordle word generation using WordService.
 * Matches the new production implementation in wordle/phases.ts
 */
const wordleRandomScenario = createWordServiceScenario({
  id: "wordle-random",
  name: "Wordle (WordService)",
  description: "Generate a 5-letter word using WordService with Math.random() entropy",
  options: { length: 5, frequency: "common" },
  extractKeys: (response) => ({
    word: (response as { word: string }).word.toUpperCase(),
  }),
});

// -----------------------------------------------------------------------------
// TopicService + LLM scenarios (topic entropy injection)
// -----------------------------------------------------------------------------

/**
 * Connections group generation with TopicService entropy.
 * Generates 1 hardest category with topic injection only.
 */
const connectionsTopicsManifest: LLMManifest = {
  calls: {
    generateConnectionsGroup: {
      description: "Generate a group of 4 related words for a Connections-style puzzle",
      prompt: `Generate a Connections-style word puzzle.

Your category MUST be directly related to one of these themes: {{topics}}
Do not ignore the themes - pick one and build your category around it.

Create a Difficulty-level 3 (Purple) category with exactly 4 words.
Difficulty 3 means: tricky connection, wordplay, obscure or surprising.

Rules:
- Each word must be 9 characters or fewer
- Words should be single words, not phrases
- Words should be common English words
- Category names should be short (2-4 words)

Example categories:
- "_____ BALL": BEACH, BASKET, FOOT, SNOW
- "They have shells": TACO, TURTLE, LOBSTER, PISTACHIO
- "Anagrams of STOP": POTS, TOPS, SPOT, OPTS`,
      schema: z.object({
        category: z.string(),
        words: z.array(z.string()).length(4),
      }),
      tier: "balanced",
      temperature: 0.9,
    },
  },
};

const connectionsTopicsScenario = createTopicLLMScenario({
  id: "connections-topics",
  name: "Connections (TopicService + LLM)",
  description: "Generate 1 category with topic entropy only",
  manifest: connectionsTopicsManifest,
  callId: "generateConnectionsGroup",
  topicOptions: {
    count: 5,
    diverse: true,
  },
  extractKeys: (response) => {
    const r = response as { category: string; words: string[] };
    return {
      category: r.category.toLowerCase(),
      answers: r.words.map((w) => w.toLowerCase()),
    };
  },
});

// -----------------------------------------------------------------------------
// Example Injection scenario
// -----------------------------------------------------------------------------

/**
 * Pool of diverse Connections examples for random sampling.
 * Covers various category structures: fill-in-blank, shared properties,
 * wordplay, locations, anagrams, homophones, etc.
 */
const CONNECTIONS_EXAMPLES = [
  // Related groupings
  '"CAT BREEDS": SIAMESE, RAGDOLL, SPHINX, MAINE COON',
  '"CAPITAL CITIES": TOKYO, WASHINGTON, PARIS, LONDON',
  '"SPORTS EQUIPMENT": RACKET, GLOVE, TAPE, HURDLE',

  // Fill-in-blank patterns
  '"_____ BALL": BEACH, BASKET, FOOT, SNOW',
  '"FIRE _____": DRILL, ESCAPE, TRUCK, WORKS',
  '"_____ MARKET": FLEA, STOCK, SUPER, BLACK',

  // Shared properties
  '"They have shells": TACO, TURTLE, LOBSTER, PISTACHIO',
  '"Things with keys": PIANO, MAP, FLORIDA, COMPUTER',
  '"They come in pairs": DICE, TWINS, SCISSORS, LUNGS',

  // Locations
  '"Things in a dentist\'s office": CHAIR, DRILL, MIRROR, FLOSS',
  '"Found on a pizza": CHEESE, PEPPER, MUSHROOM, CRUST',
  '"At the beach": SAND, WAVE, SHELL, TOWEL',

  // Wordplay - anagrams
  '"Anagrams of STOP": POTS, TOPS, SPOT, OPTS',
  '"Anagrams of LISTEN": SILENT, TINSEL, ENLIST, INLETS',

  // Wordplay - homophones
  '"Homophones of numbers": WON, TOO, ATE, FOR',
  '"Sound like letters": SEA, BEE, JAY, GEE',

  // Hidden words
  // '"Words containing CAT": SCATTER, LOCATE, VACATION, EDUCATED',
  // '"Words containing ANT": GIANT, PLANT, VACANT, ELEGANT',

  // Double meanings
  '"They can be high or low": TIDE, STAKES, FIVE, MAINTENANCE',
  '"Types of bars": GOLD, SALAD, CROW, HANDLE',

  // Pop culture
  '"Classic movie stars": BOGART, CHAPLIN, GRANT, HEPBURN',
  '"Repeated Sports Team Names": WILDCATS, BEARS, CARDINALS, EAGLES',
];

/**
 * Connections manifest with example injection placeholder.
 */
const connectionsExamplesManifest: LLMManifest = {
  calls: {
    generateConnectionsGroup: {
      description: "Generate a group of 4 related words for a Connections-style puzzle",
      prompt: `Generate a Connections-style word puzzle.

Your category MUST be directly related to one of these themes: {{topics}}
Do not ignore the themes - pick one and build your category around it.

Create a Difficulty-level 3 (Purple) category with exactly 4 words.
Difficulty 3 means: tricky connection, wordplay, obscure or surprising.

Rules:
- Each word must be 9 characters or fewer
- Words should be single words, not phrases
- Words should be common English words
- Category names should be short (2-4 words)

Example categories (use these as inspiration for structure, not content):
{{examples}}`,
      schema: z.object({
        category: z.string(),
        words: z.array(z.string()).length(4),
      }),
      tier: "balanced",
      temperature: 0.9,
    },
  },
};

/**
 * Connections scenario with example injection.
 * Randomly samples 4 examples from a pool of ~17 to provide structural variance.
 */
const connectionsExamplesScenario: Scenario = {
  id: "connections-examples",
  name: "Connections (TopicService + Example Injection)",
  description: "Generate 1 category with topic + randomly sampled examples",
  metadata: {
    type: "topic-examples-llm",
    tier: "balanced",
    temperature: 0.9,
    topicCount: 5,
    examplePoolSize: CONNECTIONS_EXAMPLES.length,
    examplesPerCall: 4,
  },
  run: async () => {
    const randomService = createRandomService();
    const topicService = createTopicService(randomService);

    // Get random topics for thematic entropy
    const topics = topicService.getRandomTopics(5, { diverse: true });

    // Randomly sample 4 examples from the pool
    const shuffledExamples = randomService.shuffle([...CONNECTIONS_EXAMPLES]);
    const sampledExamples = shuffledExamples.slice(0, 4);

    // Call LLM with topics and sampled examples
    const llmService = new LLMServiceImpl(connectionsExamplesManifest, 0, 0, noopCallLogger);
    return llmService.call("generateConnectionsGroup", {
      topics: topics.map((t) => t.label).join(", "),
      examples: sampledExamples.map((ex) => `- ${ex}`).join("\n"),
    });
  },
  extractKeys: (response) => {
    const r = response as { category: string; words: string[] };
    return {
      category: r.category.toLowerCase(),
      answers: r.words.map((w) => w.toLowerCase()),
    };
  },
};

/**
 * Survey Says question generation with TopicService entropy.
 * Matches the production implementation in survey-says/phases.ts
 */
const surveySaysTopicsScenario = createTopicLLMScenario({
  id: "survey-says-topics",
  name: "Survey Says (TopicService + LLM)",
  description: "Generate a Family Feud style question with topic entropy - matches production",
  manifest: surveySaysGame.manifest.llm!,
  callId: "generateSurveyQuestion",
  topicOptions: {
    count: 5,
    diverse: true,
    categories: ["pop-culture", "food", "everyday-life", "nature", "sports"],
  },
  extractKeys: (response) => {
    const r = response as { question: string };
    return { question: r.question.toLowerCase() };
  },
});

/**
 * Lighthouse Keeper puzzle generation.
 *
 * Generates a 5x5 grid puzzle with:
 * - Lighthouse position and beam direction
 * - Ship (target) position
 * - Rock obstacles that block the direct path
 *
 * The puzzle should be solvable by placing mirrors to redirect the beam.
 */
const lighthousePuzzleSchema = z.object({
  lighthouse: z.object({
    row: z.number().min(0).max(4),
    col: z.number().min(0).max(4),
    direction: z.enum(["N", "E", "S", "W"]),
  }),
  ship: z.object({
    row: z.number().min(0).max(4),
    col: z.number().min(0).max(4),
  }),
  rocks: z.array(
    z.object({
      row: z.number().min(0).max(4),
      col: z.number().min(0).max(4),
    }),
  ),
});

type LighthousePuzzle = z.infer<typeof lighthousePuzzleSchema>;

const lighthouseManifest: LLMManifest = {
  calls: {
    generatePuzzle: {
      description: "Generate a Lighthouse Keeper puzzle layout",
      prompt: `Generate a puzzle for the Lighthouse Keeper game.

The game is played on a 5x5 grid (rows and columns 0-4). The player must guide a beam of light from a lighthouse to a ship by placing mirrors.

Generate a puzzle with:
1. A lighthouse position (row, col) and the direction its beam initially points (N/E/S/W)
2. A ship position (row, col) that the beam must reach
3. Rock obstacles (2-5 rocks) that block the direct path

Rules:
- The lighthouse and ship cannot be in the same cell
- Rocks cannot overlap with the lighthouse or ship
- The puzzle should be SOLVABLE with 1-3 mirrors
- Place rocks strategically to require mirror placement
- The beam should NOT be able to reach the ship directly
- IMPORTANT: Do not place a rock immediately adjacent to the lighthouse in the beam's direction

Examples of good puzzles:
- Lighthouse at (0,0) facing E, ship at (4,4), rocks blocking the diagonal
- Lighthouse at (2,0) facing E, ship at (2,4), rocks in the middle requiring detour
- Lighthouse at (0,2) facing S, ship at (4,0), rocks forcing a zigzag path`,
      schema: lighthousePuzzleSchema,
      tier: "balanced",
      temperature: 0.9,
    },
  },
};

const lighthouseScenario = createLLMScenario({
  id: "lighthouse",
  name: "Lighthouse Keeper (LLM only)",
  description: "Generate puzzle without demonstration entropy - baseline for comparison",
  manifest: lighthouseManifest,
  callId: "generatePuzzle",
  extractKeys: (response) => {
    const puzzle = response as LighthousePuzzle;

    // Serialize the full puzzle for total uniqueness check
    const fullPuzzle = JSON.stringify({
      lighthouse: puzzle.lighthouse,
      ship: puzzle.ship,
      rocks: puzzle.rocks.sort((a, b) => a.row * 10 + a.col - (b.row * 10 + b.col)),
    });

    // Individual dimensions for granular analysis
    const lighthousePos = `${puzzle.lighthouse.row},${puzzle.lighthouse.col}`;
    const lighthouseDir = puzzle.lighthouse.direction;
    const shipPos = `${puzzle.ship.row},${puzzle.ship.col}`;
    const rockCount = String(puzzle.rocks.length);

    return {
      puzzle: fullPuzzle,
      lighthousePos,
      lighthouseDir,
      shipPos,
      rockCount,
    };
  },
});

/**
 * Lighthouse Keeper with demonstration entropy.
 * Uses the game's actual manifest which includes the demonstrations pool.
 * This matches production behavior and tests the declarative entropy injection.
 */
const lighthouseExamplesScenario: Scenario = {
  id: "lighthouse-examples",
  name: "Lighthouse Keeper (Demonstrations)",
  description: "Generate puzzle with demonstration entropy - matches production",
  metadata: {
    type: "demonstrations-llm",
    tier: "balanced",
    temperature: 0.9,
    demonstrationPoolSize:
      lighthouseKeeperGame.manifest.llm!.demonstrations!["board-layouts"].items.length,
    demonstrationsPerCall: 3,
  },
  run: async () => {
    const llmService = new LLMServiceImpl(lighthouseKeeperGame.manifest.llm!, 0, 0, noopCallLogger);
    return llmService.call("generateBoard", {});
  },
  extractKeys: (response) => {
    const puzzle = response as LighthousePuzzle;

    // Serialize the full puzzle for total uniqueness check
    const fullPuzzle = JSON.stringify({
      lighthouse: puzzle.lighthouse,
      ship: puzzle.ship,
      rocks: puzzle.rocks.sort((a, b) => a.row * 10 + a.col - (b.row * 10 + b.col)),
    });

    // Individual dimensions for granular analysis
    const lighthousePos = `${puzzle.lighthouse.row},${puzzle.lighthouse.col}`;
    const lighthouseDir = puzzle.lighthouse.direction;
    const shipPos = `${puzzle.ship.row},${puzzle.ship.col}`;
    const rockCount = String(puzzle.rocks.length);

    return {
      puzzle: fullPuzzle,
      lighthousePos,
      lighthouseDir,
      shipPos,
      rockCount,
    };
  },
};

/**
 * All available scenarios.
 * Add new scenarios here to extend the evaluation.
 *
 * Organized by type:
 * - LLM-only: baseline scenarios without entropy injection
 * - WordService: deterministic word selection with Math.random() entropy
 * - TopicService + LLM: topic entropy injection for variety
 */
const ALL_SCENARIOS: Scenario[] = [
  // LLM-only baselines (for comparison)
  surveySaysScenario,
  connectionsScenario,

  // WordService scenarios
  wordleRandomScenario,

  // TopicService + LLM scenarios
  connectionsTopicsScenario,
  surveySaysTopicsScenario,

  // Example/demonstration injection scenarios
  connectionsExamplesScenario,

  // Puzzle scenarios - LLM-only vs demonstrations A/B test
  lighthouseScenario,
  lighthouseExamplesScenario,
];

// ============================================================================
// Trial Execution with Concurrency Control
// ============================================================================

interface TrialsOutput {
  results: TrialResult[];
  totalDurationMs: number;
}

async function runTrials(
  scenario: Scenario,
  trialCount: number,
  concurrency: number,
): Promise<TrialsOutput> {
  const results: TrialResult[] = [];
  const pending: Promise<void>[] = [];
  let completedCount = 0;
  let totalDurationMs = 0;

  async function runSingleTrial(trialIndex: number): Promise<void> {
    const result: TrialResult = {
      trialIndex,
      keys: {},
    };

    try {
      const startTime = Date.now();
      const response = await scenario.run();
      totalDurationMs += Date.now() - startTime;
      result.keys = scenario.extractKeys(response);
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
    }

    results[trialIndex] = result;
    completedCount++;

    // Progress logging every 10 trials
    if (completedCount % 10 === 0 || completedCount === trialCount) {
      logger.info(`  [${scenario.id}] ${completedCount}/${trialCount} trials complete`);
    }
  }

  // Run trials with concurrency control
  for (let i = 0; i < trialCount; i++) {
    const promise = runSingleTrial(i);
    pending.push(promise);

    // Wait if we've hit the concurrency limit
    if (pending.length >= concurrency) {
      await Promise.race(pending);
      // Remove completed promises
      for (let j = pending.length - 1; j >= 0; j--) {
        const p = pending[j];
        const settled = await Promise.race([
          p.then(() => true).catch(() => true),
          Promise.resolve(false),
        ]);
        if (settled) {
          pending.splice(j, 1);
        }
      }
    }
  }

  // Wait for remaining trials
  await Promise.all(pending);

  return { results, totalDurationMs };
}

// ============================================================================
// Metrics Calculation
// ============================================================================

function calculateDimensionMetrics(
  values: DimensionValue[],
  _totalSuccessful: number,
): DimensionMetrics {
  const keyCounts = new Map<string, number>();
  let totalKeys = 0;

  for (const value of values) {
    const keys = Array.isArray(value) ? value : [value];
    for (const key of keys) {
      const normalized = key.toLowerCase().trim();
      keyCounts.set(normalized, (keyCounts.get(normalized) || 0) + 1);
      totalKeys++;
    }
  }

  const uniqueCount = keyCounts.size;
  const noveltyRate = totalKeys > 1 ? (uniqueCount - 1) / (totalKeys - 1) : uniqueCount > 0 ? 1 : 0;
  const repeatRate = 1 - noveltyRate;

  const topRepeats = [...keyCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, count]) => ({ key, count }));

  return { uniqueCount, noveltyRate, repeatRate, topRepeats };
}

function calculateMetrics(trials: TrialResult[], totalDurationMs: number): ScenarioMetrics {
  const successful = trials.filter((t) => !t.error);
  const failed = trials.filter((t) => t.error);
  const totalSuccessful = successful.length;

  // Discover dimension names from first successful trial
  const dimensionNames = successful.length > 0 ? Object.keys(successful[0].keys) : [];

  // Calculate metrics for each dimension
  const dimensions: Record<string, DimensionMetrics> = {};
  for (const dim of dimensionNames) {
    const values = successful.map((t) => t.keys[dim]);
    dimensions[dim] = calculateDimensionMetrics(values, totalSuccessful);
  }

  // Overall novelty rate: average across all dimensions
  const noveltyRates = Object.values(dimensions).map((d) => d.noveltyRate);
  const overallNoveltyRate =
    noveltyRates.length > 0 ? noveltyRates.reduce((sum, r) => sum + r, 0) / noveltyRates.length : 0;
  const overallRepeatRate = 1 - overallNoveltyRate;

  const avgDurationMs = successful.length > 0 ? totalDurationMs / successful.length : 0;

  return {
    totalTrials: trials.length,
    successfulTrials: successful.length,
    failedTrials: failed.length,
    dimensions,
    overallNoveltyRate,
    overallRepeatRate,
    avgDurationMs: Math.round(avgDurationMs),
  };
}

// ============================================================================
// Helpers
// ============================================================================

function formatMetadata(metadata: Record<string, unknown> | undefined): string {
  if (!metadata) return "";
  const parts: string[] = [];
  if (metadata.type) parts.push(`type: ${metadata.type}`);
  if (metadata.tier) parts.push(`tier: ${metadata.tier}`);
  if (metadata.temperature !== undefined) parts.push(`temp: ${metadata.temperature}`);
  if (metadata.topicCount !== undefined) parts.push(`topics: ${metadata.topicCount}`);
  if (metadata.options) {
    const opts = metadata.options as Record<string, unknown>;
    if (opts.length) parts.push(`length: ${opts.length}`);
    if (opts.frequency) parts.push(`freq: ${opts.frequency}`);
  }
  return parts.length > 0 ? `(${parts.join(", ")})` : "";
}

// ============================================================================
// CLI and Main
// ============================================================================

function parseArgs() {
  const result = yargs(hideBin(process.argv))
    .version(false)
    .option("trials", {
      alias: "t",
      describe: "Number of trials per scenario",
      type: "number",
      default: 100,
    })
    .option("concurrency", {
      alias: "c",
      describe: "Maximum concurrent LLM calls",
      type: "number",
      default: 10,
    })
    .option("scenario", {
      alias: "s",
      describe: "Run only a specific scenario (by id)",
      type: "string",
    })
    .example("$0", "Run all scenarios with 100 trials each")
    .example("$0 --trials 50", "Run with 50 trials")
    .example("$0 --scenario wordle", "Run only the Wordle scenario")
    .help()
    .parseSync();

  return {
    trials: result.trials as number,
    concurrency: result.concurrency as number,
    scenario: result.scenario as string | undefined,
  };
}

async function main() {
  const args = parseArgs();

  // Filter scenarios if specific one requested
  const scenarios = args.scenario
    ? ALL_SCENARIOS.filter((s) => s.id === args.scenario)
    : ALL_SCENARIOS;

  if (scenarios.length === 0) {
    logger.error(`Unknown scenario: ${args.scenario}`);
    logger.info(`Available scenarios: ${ALL_SCENARIOS.map((s) => s.id).join(", ")}`);
    process.exit(1);
  }

  logger.info("🎲 LLM Randomness Evaluation");
  logger.info(`   Trials per scenario: ${args.trials}`);
  logger.info(`   Concurrency: ${args.concurrency}`);
  logger.info(`   Scenarios: ${scenarios.map((s) => s.id).join(", ")}`);
  logger.info("");

  const results: ScenarioResult[] = [];

  for (const scenario of scenarios) {
    const metadataStr = formatMetadata(scenario.metadata);

    logger.info(`📊 Running scenario: ${scenario.name}`);
    logger.info(`   ${scenario.description}`);
    if (metadataStr) logger.info(`   ${metadataStr}`);

    const { results: trials, totalDurationMs } = await runTrials(
      scenario,
      args.trials,
      args.concurrency,
    );
    const metrics = calculateMetrics(trials, totalDurationMs);

    const dimensionNames = Object.keys(metrics.dimensions);

    results.push({
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      metadata: scenario.metadata,
      dimensionNames,
      trials,
      metrics,
    });

    // Log scenario summary
    logger.info(`   ✅ Complete: ${metrics.successfulTrials}/${metrics.totalTrials} successful`);
    logger.info(`   ⏱️  Avg duration: ${metrics.avgDurationMs}ms`);
    logger.info("");

    // Log per-dimension metrics
    for (const [dimName, dimMetrics] of Object.entries(metrics.dimensions)) {
      logger.info(`   📊 Dimension: ${dimName}`);
      logger.info(`      Unique: ${dimMetrics.uniqueCount}`);
      logger.info(`      Novelty: ${(dimMetrics.noveltyRate * 100).toFixed(1)}%`);
      logger.info(`      Repeat: ${(dimMetrics.repeatRate * 100).toFixed(1)}%`);
      if (dimMetrics.topRepeats.length > 0) {
        logger.info("      Top repeats:");
        for (const { key, count } of dimMetrics.topRepeats.slice(0, 3)) {
          const truncated = key.length > 70 ? `${key.slice(0, 70)}...` : key;
          logger.info(`         "${truncated}": ${count} times`);
        }
      }
    }

    logger.info("");
    logger.info(
      `   🎯 Overall novelty: ${(metrics.overallNoveltyRate * 100).toFixed(1)}% (avg across dimensions)`,
    );
    logger.info("");
  }

  // Calculate overall summary across all scenarios
  const allNoveltyRates = results.map((r) => r.metrics.overallNoveltyRate);
  const overallNoveltyRate =
    allNoveltyRates.length > 0
      ? allNoveltyRates.reduce((sum, r) => sum + r, 0) / allNoveltyRates.length
      : 0;

  const output: EvalOutput = {
    timestamp: new Date().toISOString(),
    config: {
      trials: args.trials,
      concurrency: args.concurrency,
      scenarios: scenarios.map((s) => s.id),
    },
    results,
    summary: {
      overallNoveltyRate,
      overallRepeatRate: 1 - overallNoveltyRate,
    },
  };

  // Save results
  const workspaceRoot = await findWorkspaceRoot();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
  const outputPath = path.join(
    workspaceRoot,
    "packages",
    "loom",
    "eval-results",
    `llm-randomness-${timestamp}.json`,
  );

  await fs.writeFile(outputPath, JSON.stringify(output, null, 2));

  logger.info("📋 Summary");
  logger.info(`   Overall novelty rate: ${(overallNoveltyRate * 100).toFixed(1)}%`);
  logger.info(`   Overall repeat rate: ${((1 - overallNoveltyRate) * 100).toFixed(1)}%`);
  logger.info(`\n📁 Results saved to: ${outputPath}`);
}

main().catch((error) => {
  logger.error("Fatal error:", error);
  process.exit(1);
});
