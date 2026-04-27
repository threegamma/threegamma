import type {
  ConversationRepository,
  GameRepository,
  LoomGameContentRepository,
  LoomGameContentRow,
} from "@fifth-door/db/repositories";
import {
  createCompletion,
  extractJSON,
  inferSchemaFromExample,
  MODELS,
} from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { formatDateEastern } from "@fifth-door/utils";

/** Special key used to store curated demonstration examples for a content type */
export const DEMONSTRATIONS_KEY = "demonstrations";

interface GenerateNextContentParams {
  sessionId: number;
  contentId: number;
  count: number;
  targetDate?: string;
}

interface GeneratedContentItem {
  id: number;
  contentType: string;
  key: string | null;
  content: unknown;
}

interface GenerateNextContentResult {
  items: GeneratedContentItem[];
}

/** Example content item for generation context - can be from demonstrations or recent content */
interface ExampleContent {
  content: unknown;
  label?: string;
}

interface ContentGenerationContext {
  gameId: number;
  contentType: string;
  examples: ExampleContent[];
  structureExample: unknown;
  responseSchema?: Record<string, unknown>;
}

export class ContentGenerationService {
  constructor(
    private conversationRepository: ConversationRepository,
    private gameRepository: GameRepository,
    private loomGameContentRepository: LoomGameContentRepository,
  ) {}

  /**
   * Get session and game, validating they exist
   */
  private async getSessionAndGame(sessionId: number) {
    const conversation = await this.conversationRepository.findById(sessionId);
    if (!conversation) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (!conversation.gameId) {
      throw new Error("No game exists for this session");
    }

    const game = await this.gameRepository.findById(conversation.gameId);
    if (!game) {
      throw new Error("Game not found");
    }

    return { conversation, game };
  }

  /**
   * Detect the key type from a content key string
   */
  private detectKeyType(key: string | null): string | null {
    if (!key) return null;

    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return "date";
    if (/^\d+$/.test(key)) return "number";
    if (/^\d{4}-\d{2}-\d{2}T/.test(key)) return "datetime";
    if (/^(.+?)-(\d+)$/.test(key)) return "prefixed-number";
    return "string";
  }

  /**
   * Calculate the next key in a sequence
   */
  private calculateNextKey(
    baseKey: string | null,
    keyType: string | null,
    offset: number,
  ): string | null {
    if (!baseKey || !keyType) return null;

    if (keyType === "date") {
      const date = new Date(`${baseKey}T12:00:00`);
      date.setDate(date.getDate() + offset);
      return formatDateEastern(date);
    }
    if (keyType === "number") {
      return (Number.parseInt(baseKey, 10) + offset).toString();
    }
    if (keyType === "datetime") {
      const date = new Date(baseKey);
      date.setDate(date.getDate() + offset);
      return date.toISOString();
    }
    if (keyType === "prefixed-number") {
      const match = baseKey.match(/^(.+?)-(\d+)$/);
      if (match) {
        return `${match[1]}-${Number.parseInt(match[2], 10) + offset}`;
      }
    }
    return baseKey;
  }

  /**
   * Get the last N content items sorted by date key (most recent first)
   */
  private getRecentContentByDate(
    content: LoomGameContentRow[],
    maxCount: number,
  ): LoomGameContentRow[] {
    return [...content]
      .filter((c) => c.key && /^\d{4}-\d{2}-\d{2}$/.test(c.key))
      .sort((a, b) => (b.key || "").localeCompare(a.key || ""))
      .slice(0, maxCount);
  }

  /**
   * Get demonstrations for a content type if they exist
   * Returns an array of example content items
   */
  private async getDemonstrations(gameId: number, contentType: string): Promise<ExampleContent[]> {
    const row = await this.loomGameContentRepository.getByKey(
      gameId,
      contentType,
      DEMONSTRATIONS_KEY,
    );

    if (!row || !row.content) {
      return [];
    }

    const content = row.content;
    if (!Array.isArray(content)) {
      logger.warn("Demonstrations content is not an array", { gameId, contentType });
      return [];
    }

    return content.map((item, idx) => ({
      content: item,
      label: `Example ${idx + 1}`,
    }));
  }

  /**
   * Get examples for content generation, preferring demonstrations over recent content
   */
  private async getExamplesForGeneration(
    gameId: number,
    contentType: string,
    existingContent: LoomGameContentRow[],
    maxExamples: number = 5,
  ): Promise<ExampleContent[]> {
    // First try demonstrations
    const demonstrations = await this.getDemonstrations(gameId, contentType);
    if (demonstrations.length > 0) {
      // Randomly sample from demonstrations
      const shuffled = [...demonstrations].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, maxExamples);
    }

    // Fall back to recent date-keyed content, then any content
    const recentContent = this.getRecentContentByDate(existingContent, maxExamples);
    if (recentContent.length > 0) {
      return recentContent.map((row) => ({
        content: row.content,
        label: row.key || undefined,
      }));
    }

    return existingContent.slice(0, maxExamples).map((row) => ({
      content: row.content,
      label: row.key || undefined,
    }));
  }

  /**
   * Build the examples section of the prompt
   * Randomizes order to avoid biasing the LLM toward any particular pattern
   */
  private buildExamplesSection(examples: ExampleContent[]): string {
    if (examples.length === 0) return "";

    // Shuffle to avoid bias
    const shuffled = [...examples].sort(() => Math.random() - 0.5);

    let section =
      "\n\nExample content (DO NOT REPEAT these - create something NEW and DIFFERENT):\n";
    shuffled.forEach((item, idx) => {
      const label = item.label ? ` (${item.label})` : "";
      section += `\n${idx + 1}.${label}
${JSON.stringify(item.content, null, 2)}\n`;
    });

    return section;
  }

  /**
   * Generate content using the LLM with optional structured outputs
   */
  private async generateContentWithLLM(
    context: ContentGenerationContext,
    targetKey: string | null,
  ): Promise<unknown> {
    const { examples, structureExample, responseSchema } = context;

    const examplesSection = this.buildExamplesSection(examples);

    const systemMessage = `You are a content generator for games. Generate JSON content that matches the provided structure exactly.

CRITICAL RULES:
- Output ONLY valid JSON matching the structure below
- Do NOT repeat or duplicate content from the recent examples
- Each piece of content must be unique and creative
- Maintain the same difficulty level and style as the examples`;

    // Build structure section - use example if available, otherwise describe schema
    let structureSection: string;
    if (structureExample) {
      structureSection = `STRUCTURE TO FOLLOW:
${JSON.stringify(structureExample, null, 2)}`;
    } else if (responseSchema) {
      structureSection = `JSON SCHEMA TO FOLLOW:
${JSON.stringify(responseSchema, null, 2)}`;
    } else {
      throw new Error("Cannot generate content without structure example or schema");
    }

    const prompt = `Generate 1 piece of new content${targetKey ? ` for date "${targetKey}"` : ""}.

${structureSection}
${examplesSection}
REQUIREMENTS:
1. Match the exact structure and field names shown above
2. Create UNIQUE content - do NOT copy or closely resemble any recent examples
3. Be creative while maintaining the same style and difficulty
4. Output ONLY the JSON object, nothing else`;

    const response = await createCompletion({
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: prompt },
      ],
      model: MODELS.GEMINI_3_FLASH,
      temperature: 0.8,
      maxTokens: 2048,
      responseSchema,
    });

    const generatedText = response.message.content.trim();

    // With structured outputs, the response should be valid JSON directly
    // But we still parse it to handle any edge cases
    if (responseSchema) {
      try {
        return JSON.parse(generatedText);
      } catch {
        logger.warn("Structured output parsing failed, falling back to extraction", {
          responseLength: generatedText.length,
          rawResponse: generatedText,
        });
      }
    }

    return extractJSON(generatedText);
  }

  /**
   * Validate that generated content is a non-empty object
   */
  private validateContent(content: unknown): Record<string, unknown> {
    if (!content || typeof content !== "object" || Array.isArray(content)) {
      throw new Error(
        `Expected JSON object but got ${typeof content}${Array.isArray(content) ? " (array)" : ""}`,
      );
    }

    // Extract nested content if LLM wrapped it
    let obj = content as Record<string, unknown>;
    if ("content" in obj && typeof obj.content === "object" && obj.content !== null) {
      obj = obj.content as Record<string, unknown>;
    }

    if (Object.keys(obj).length === 0) {
      throw new Error("Generated content is empty");
    }

    return obj;
  }

  async generateNextContent(params: GenerateNextContentParams): Promise<GenerateNextContentResult> {
    const { sessionId, contentId, count, targetDate } = params;

    const { game } = await this.getSessionAndGame(sessionId);

    // Get the current content being viewed
    const currentContent = await this.loomGameContentRepository.getById(contentId);
    if (!currentContent) {
      throw new Error(`Content not found: ${contentId}`);
    }

    const keyType = this.detectKeyType(currentContent.key);

    // Get all content of the same type (excluding demonstrations)
    const allContent = await this.loomGameContentRepository.listByType(
      game.id,
      currentContent.contentType,
    );
    const regularContent = allContent.filter((c) => c.key !== DEMONSTRATIONS_KEY);

    // Get examples (prefers demonstrations, falls back to recent content)
    const examples = await this.getExamplesForGeneration(
      game.id,
      currentContent.contentType,
      regularContent,
    );

    // Get recent content for base key calculation
    const recentContent = this.getRecentContentByDate(regularContent, 5);

    // Determine base key for sequence calculation
    let baseKey = currentContent.key;
    if (targetDate && keyType === "date") {
      baseKey = targetDate;
    } else if (recentContent.length > 0 && keyType === "date") {
      baseKey = recentContent[0].key;
    }

    // Whether we're regenerating the existing row vs creating new
    const isRegenerating = count === 1 && !targetDate;

    // Infer schema from existing content for structured outputs
    const responseSchema = inferSchemaFromExample(currentContent.content);

    const context: ContentGenerationContext = {
      gameId: game.id,
      contentType: currentContent.contentType,
      examples,
      structureExample: currentContent.content,
      responseSchema,
    };

    // Create placeholder rows and generate content
    const results: Array<
      { success: true; row: LoomGameContentRow } | { success: false; error: string }
    > = [];

    for (let i = 0; i < count; i++) {
      const targetKey =
        isRegenerating && i === 0
          ? currentContent.key
          : this.calculateNextKey(baseKey, keyType, i + (isRegenerating || targetDate ? 0 : 1));

      try {
        // Create or reuse placeholder
        let rowId: number;
        if (isRegenerating && i === 0) {
          rowId = currentContent.id;
        } else {
          const placeholder = await this.loomGameContentRepository.create({
            gameId: game.id,
            contentType: currentContent.contentType,
            key: targetKey,
            content: {},
            isSeeded: true,
          });
          rowId = placeholder.id;
        }

        logger.debug(`Generating content for row`, { rowId, key: targetKey, index: i });

        const generatedContent = await this.generateContentWithLLM(context, targetKey);
        const validatedContent = this.validateContent(generatedContent);

        const updatedRow = await this.loomGameContentRepository.updateContent(
          rowId,
          validatedContent,
          { isSeeded: true },
        );

        logger.info(`Successfully generated content`, {
          rowId: updatedRow.id,
          key: updatedRow.key,
        });

        results.push({ success: true, row: updatedRow });
      } catch (error) {
        logger.error(`Failed to generate content`, { error, index: i, key: targetKey });
        results.push({
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const successfulResults = results.filter((r) => r.success) as Array<{
      success: true;
      row: LoomGameContentRow;
    }>;
    const failedCount = results.filter((r) => !r.success).length;

    if (failedCount > 0) {
      logger.warn(`Some content generation failed`, {
        total: count,
        successful: successfulResults.length,
        failed: failedCount,
      });
    }

    return {
      items: successfulResults.map((r) => ({
        id: r.row.id,
        contentType: r.row.contentType,
        key: r.row.key,
        content: r.row.content,
      })),
    };
  }

  /**
   * Preview content for a given number of days starting from the given date.
   * Returns existing content for days that have it, generates new content for missing days.
   * Generated content is NOT saved to the database - it's returned for preview only.
   */
  async previewContent(params: {
    sessionId: number;
    startDate: string;
    contentType: string;
    count?: number;
  }): Promise<{
    items: Array<{
      date: string;
      content: unknown;
      isExisting: boolean;
      existingId?: number;
    }>;
  }> {
    const { sessionId, startDate, contentType, count = 7 } = params;

    const { game } = await this.getSessionAndGame(sessionId);

    // Calculate the dates (using noon to avoid timezone edge cases)
    const dates: string[] = [];
    const startDateObj = new Date(`${startDate}T12:00:00`);
    for (let i = 0; i < count; i++) {
      const date = new Date(startDateObj);
      date.setDate(date.getDate() + i);
      dates.push(formatDateEastern(date));
    }

    // Get all existing content for this content type (excluding demonstrations)
    const allContent = await this.loomGameContentRepository.listByType(game.id, contentType);
    const regularContent = allContent.filter((c) => c.key !== DEMONSTRATIONS_KEY);

    // Create a map of date -> existing content
    const existingMap = new Map<string, LoomGameContentRow>();
    for (const row of regularContent) {
      if (row.key) {
        existingMap.set(row.key, row);
      }
    }

    // Determine which dates need generation
    const datesToGenerate = dates.filter((date) => !existingMap.has(date));

    // If all dates have content, return them directly
    if (datesToGenerate.length === 0) {
      return {
        items: dates.map((date) => {
          const existing = existingMap.get(date)!;
          return {
            date,
            content: existing.content,
            isExisting: true,
            existingId: existing.id,
          };
        }),
      };
    }

    // Get examples (prefers demonstrations, falls back to recent content)
    const examples = await this.getExamplesForGeneration(game.id, contentType, regularContent);

    // Build generation context
    let context: ContentGenerationContext;

    if (examples.length > 0) {
      // Use the first example as the structure example
      const structureExample = examples[0].content;
      const responseSchema = inferSchemaFromExample(structureExample);

      context = {
        gameId: game.id,
        contentType,
        examples,
        structureExample,
        responseSchema,
      };
    } else {
      // No examples - try to use stored JSON Schema from manifest
      const manifest = game.manifest as Record<string, unknown> | null;
      const contentManifest = manifest?.content as Record<
        string,
        { description?: string; jsonSchema?: Record<string, unknown> }
      > | null;
      const contentDef = contentManifest?.[contentType];

      if (!contentDef?.jsonSchema) {
        // No examples and no stored schema - cannot generate
        return {
          items: dates.map((date) => {
            const existing = existingMap.get(date);
            return existing
              ? { date, content: existing.content, isExisting: true, existingId: existing.id }
              : { date, content: null, isExisting: false };
          }),
        };
      }

      context = {
        gameId: game.id,
        contentType,
        examples: [],
        structureExample: null,
        responseSchema: contentDef.jsonSchema,
      };
    }

    // Generate content for missing dates in parallel
    const generationPromises = datesToGenerate.map(async (date) => {
      try {
        const content = await this.generateContentWithLLM(context, date);
        const validatedContent = this.validateContent(content);

        return {
          date,
          content: validatedContent,
          isExisting: false,
        };
      } catch (error) {
        logger.error(`Failed to generate content for date ${date}`, { error });
        throw new Error(`Failed to generate content for ${date}`, { cause: error });
      }
    });

    const generatedResults = await Promise.all(generationPromises);

    // Combine existing and generated content
    const generatedMap = new Map(generatedResults.map((r) => [r.date, r]));

    const items = dates.map((date) => {
      const existing = existingMap.get(date);
      if (existing) {
        return {
          date,
          content: existing.content,
          isExisting: true,
          existingId: existing.id,
        };
      }
      const generated = generatedMap.get(date);
      if (generated) {
        return {
          date,
          content: generated.content,
          isExisting: false,
        };
      }
      throw new Error(`No content found or generated for date ${date}`);
    });

    return { items };
  }

  /**
   * Get demonstrations for a content type
   * Returns the array of curated example content
   */
  async getContentDemonstrations(params: {
    sessionId: number;
    contentType: string;
  }): Promise<{ demonstrations: unknown[] }> {
    const { sessionId, contentType } = params;
    const { game } = await this.getSessionAndGame(sessionId);

    const row = await this.loomGameContentRepository.getByKey(
      game.id,
      contentType,
      DEMONSTRATIONS_KEY,
    );

    if (!row || !row.content) {
      return { demonstrations: [] };
    }

    const content = row.content;
    if (!Array.isArray(content)) {
      logger.warn("Demonstrations content is not an array", { gameId: game.id, contentType });
      return { demonstrations: [] };
    }

    return { demonstrations: content };
  }

  /**
   * Set demonstrations for a content type
   * Replaces the entire array of curated examples
   */
  async setContentDemonstrations(params: {
    sessionId: number;
    contentType: string;
    demonstrations: unknown[];
  }): Promise<{ count: number }> {
    const { sessionId, contentType, demonstrations } = params;
    const { game } = await this.getSessionAndGame(sessionId);

    await this.loomGameContentRepository.upsert({
      gameId: game.id,
      contentType,
      key: DEMONSTRATIONS_KEY,
      content: demonstrations,
      isSeeded: true,
    });

    return { count: demonstrations.length };
  }

  /**
   * Get the count of demonstrations for a content type
   */
  async getDemonstrationsCount(params: {
    sessionId: number;
    contentType: string;
  }): Promise<number> {
    const result = await this.getContentDemonstrations(params);
    return result.demonstrations.length;
  }
}
