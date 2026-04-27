import type { PatternDetector } from "../types";

export const serviceDetectors: PatternDetector[] = [
  {
    id: "svc-llm",
    category: "services",
    label: "LLM calls",
    detect: (g) => g.manifestIncludes("llm:") && g.sourceIncludes("services.llm.call"),
    searchEntry: {
      description:
        "AI-powered game mechanics using LLM calls. Declare calls in manifest with prompt, schema, and tier. Invoke with services.llm.call() in phases. Use for generating content, judging answers, or creative evaluation. As a best practice, any action that triggers an LLM call must show a LoadingOverlay with the client-side isSubmitting Zustand pattern — onAction is atomic, so server-side state flags won't reach the client. See 'Client Side Loading' in LLMService docs.",
      apis: ["LLMService", "services.llm.call", "LLMManifest", "LLMCallConfig", "LoadingOverlay"],
      agentsMdSection: "LLMService - AI Integration",
    },
  },
  {
    id: "svc-llm-demonstrations",
    category: "services",
    label: "LLM demonstrations/entropy",
    detect: (g) => g.manifestIncludes("demonstrations:"),
    searchEntry: {
      description:
        "LLM demonstrations for structural entropy and output variety. Declare demonstration pools in manifest and reference them in LLM calls with entropy config. Prevents repetitive LLM outputs by sampling diverse example structures.",
      apis: ["DemonstrationPool", "DemonstrationEntropyConfig", "EntropyConfig"],
      agentsMdSection: "Demonstrations for Structural Entropy",
    },
  },
  {
    id: "svc-content-daily",
    category: "services",
    label: "Content loading (daily)",
    detect: (g) =>
      g.manifestIncludes('playStyle: "daily"') &&
      g.sourceContains(/services\.content\.(require|get)/),
    searchEntry: {
      description:
        "Daily puzzle game that loads content from database. Declare content types in manifest with schema. Load today's puzzle in onEnter using services.date.today() and services.content.require(). Each day has different content keyed by date string.",
      apis: [
        "ContentService",
        "services.content.require",
        "services.date.today",
        "ContentManifest",
        "DateService",
      ],
      agentsMdSection: "ContentService - Game Content",
    },
  },
  {
    id: "svc-content-static",
    category: "services",
    label: "Content loading (static/non-daily)",
    detect: (g) =>
      !g.manifestIncludes('playStyle: "daily"') &&
      g.sourceContains(/services\.content\.(require|get|list)/),
    searchEntry: {
      description:
        "Load pre-seeded static content like level configurations, puzzle definitions, question banks, card decks, enemy layouts, or word lists. Use for any structured game data the creator should be able to add or regenerate without recompiling. Declare content types in manifest. Load singletons with services.content.require(), collections with services.content.list<T>(). Store collections with unique keys per item via upsertGameContent. Write singletons with services.content.set(), keyed items with services.content.setKeyed().",
      apis: [
        "ContentService",
        "ContentItem",
        "services.content.require",
        "services.content.get",
        "services.content.list",
        "services.content.set",
        "services.content.setKeyed",
        "ContentManifest",
      ],
      agentsMdSection: "ContentService - Game Content",
    },
  },
  {
    id: "svc-player-content",
    category: "services",
    label: "PlayerContent (persistent player data)",
    detect: (g) => g.sourceIncludes("services.playerContent"),
    searchEntry: {
      description:
        "Persistent per-player data across game sessions. Use PlayerContentService to save and load player statistics, high scores, preferences, and progress. Declare in manifest playerContent with schema.",
      apis: [
        "PlayerContentService",
        "services.playerContent.get",
        "services.playerContent.set",
        "services.playerContent.delete",
      ],
      agentsMdSection: "PlayerContentService - Player Data",
    },
  },
  {
    id: "svc-words",
    category: "services",
    label: "WordService",
    detect: (g) => g.sourceIncludes("services.words"),
    searchEntry: {
      description:
        "Word generation and validation for word games. Use WordService for random words, anagrams, word validation, and word frequency lookups. Supports filtering by length, frequency, and letter constraints.",
      apis: [
        "WordService",
        "services.words.getRandomWord",
        "services.words.isValidWord",
        "services.words.getAnagrams",
      ],
    },
  },
  {
    id: "svc-topics",
    category: "services",
    label: "TopicService",
    detect: (g) => g.sourceIncludes("services.topics"),
    searchEntry: {
      description:
        "Thematic variety using random topics. Use TopicService to get random topics for LLM prompts, ensuring games cover diverse themes. Provides thematic entropy complementing structural entropy from demonstrations.",
      apis: ["TopicService", "services.topics.getRandomTopics", "TopicCategory"],
    },
  },
  {
    id: "svc-effects",
    category: "services",
    label: "EffectService",
    detect: (g) => g.sourceIncludes("services.effects"),
    searchEntry: {
      description:
        "Reusable named state transformations for card abilities and modifiers. Declare effects in runtime.effects. Execute with services.effects.execute(). Use for card-heavy games where multiple cards share abilities.",
      apis: ["EffectService", "services.effects.execute", "EffectManifest"],
      agentsMdSection: "EffectService - Reusable Abilities",
    },
  },
  {
    id: "svc-random",
    category: "services",
    label: "RandomService (shuffle/deal/randomChoice)",
    detect: (g) =>
      g.sourceIncludes("services.random") || g.importsAny("shuffle", "deal", "randomChoice"),
    searchEntry: {
      description:
        "Seeded randomness for reproducible game sessions. Use RandomService for shuffling decks, dealing cards, random choices, and random integers. Also available as utility imports: shuffle(), deal(), randomChoice().",
      apis: [
        "RandomService",
        "services.random.shuffle",
        "services.random.randomChoice",
        "services.random.randomInt",
        "shuffle",
        "deal",
      ],
      agentsMdSection: "RandomService - Seeded Randomness",
    },
  },
  {
    id: "svc-embedding",
    category: "services",
    label: "EmbeddingService (semantic similarity)",
    detect: (g) => g.sourceIncludes("services.embedding"),
    searchEntry: {
      description:
        "Semantic similarity scoring using embeddings. Use EmbeddingService to compare player input against target words or phrases. Returns a similarity score for hot-and-cold mechanics, clue validation, or semantic matching.",
      apis: ["EmbeddingService", "services.embedding.similarity"],
    },
  },
  {
    id: "svc-images",
    category: "services",
    label: "ImageService (random photos)",
    detect: (g) => g.sourceIncludes("services.images"),
    searchEntry: {
      description:
        "Runtime photo fetching for games that need images. Provides size, grayscale, and blur options. Returns url string that can be used directly in img HTML src tag. Consider services.date.today() as seed for daily images.",
      apis: ["ImageService", "services.images.getPhoto", "PhotoOptions"],
      agentsMdSection: "ImageService - Fetch Random Photos",
    },
  },
  {
    id: "svc-events-feedback",
    category: "services",
    label: "Events (toast + animate + sound)",
    detect: (g) =>
      g.sourceIncludes("services.events.toast") &&
      g.sourceIncludes("services.events.animate") &&
      g.sourceIncludes("services.events.playSound"),
    searchEntry: {
      description:
        "Player feedback with toast notifications, animations, and sound effects. Use services.events.toast() for messages, services.events.animate() for attention effects (shake, pulse, bounce), services.events.playSound() for audio cues.",
      apis: [
        "EventService",
        "services.events.toast",
        "services.events.animate",
        "services.events.playSound",
      ],
      agentsMdSection: "EventService - Feedback",
    },
  },
];
