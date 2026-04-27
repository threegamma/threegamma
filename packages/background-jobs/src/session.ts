import type { GameRunner, ReplaceSandboxResult } from "@fifth-door/agent-tools";
import { StaleDependenciesError } from "@fifth-door/agent-tools";
import type {
  ConversationRepository,
  GameRepository,
  GameVersionRepository,
  LoomGameContentRepository,
  LoomMessageRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type { LoomSearchService } from "@fifth-door/loom/search";
import type { AgentSession, DBMessage } from "@fifth-door/loom-agent";
import {
  type CapabilityGapService,
  ensureDependenciesInstalled,
  readDependencyInstallStatus,
  type SnapshotService,
  setupLoomSandbox,
  writeGameFiles,
} from "@fifth-door/loom-agent";
import type { SandboxHandle, SandboxService } from "@fifth-door/sandbox";
import {
  CONVERSATION_METADATA_SCHEMA,
  LOOM_MESSAGE_METADATA_SCHEMA,
  LOOM_SESSION_METADATA_SCHEMA,
} from "@fifth-door/schemas";
import type { S3Service } from "@fifth-door/utils";

/** Maximum chars for a serialized tool output in conversation history. */
const MAX_TOOL_OUTPUT_LENGTH = 2000;

/** Maximum chars for a single string value in tool input before truncation. */
const MAX_TOOL_INPUT_VALUE_LENGTH = 1000;

/**
 * Serialize tool output for conversation history.
 * Strips large binary/internal fields and truncates if needed.
 */
function serializeToolOutput(toolOutput: unknown): string {
  if (!toolOutput || typeof toolOutput !== "object") {
    return '{"success":true}';
  }

  const {
    image: _img,
    gameTestEvent: _gte,
    matchConfigEvent: _mce,
    coverArtEvent: _cae,
    assetGeneratedEvent: _age,
    diff: _diff,
    ...rest
  } = toolOutput as Record<string, unknown>;

  const json = JSON.stringify(rest);
  if (json.length <= MAX_TOOL_OUTPUT_LENGTH) return json;
  return `${json.slice(0, MAX_TOOL_OUTPUT_LENGTH)}...`;
}

/**
 * Truncate large string values in tool inputs to keep context manageable.
 * File contents (writeFile, editFile) are the main targets.
 */
function truncateToolInput(input: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && value.length > MAX_TOOL_INPUT_VALUE_LENGTH) {
      result[key] = `${value.slice(0, MAX_TOOL_INPUT_VALUE_LENGTH)}...`;
    } else {
      result[key] = value;
    }
  }
  return result;
}

export class SessionManager {
  constructor(
    private sandboxService: SandboxService,
    private conversationRepository: ConversationRepository,
    private loomMessageRepository: LoomMessageRepository,
    private gameRepository: GameRepository,
    private gameVersionRepository: GameVersionRepository,
    private loomGameContentRepository: LoomGameContentRepository,
    private loomSearchService: LoomSearchService,
    private snapshotService: SnapshotService,
    private capabilityGapService: CapabilityGapService,
    private s3Service: S3Service,
  ) {}

  /**
   * Hydrate a sandbox with framework files and game files.
   * Designed to run inside a memoized Inngest step.
   */
  async hydrateSandbox(conversationId: number): Promise<string> {
    const conversation = await this.conversationRepository.findByIdOrThrow(conversationId);

    const sandbox = await this.ensureSandbox(conversationId);

    await setupLoomSandbox(sandbox);

    const dependencyInstall = await readDependencyInstallStatus(sandbox);
    if (dependencyInstall) {
      const existingMeta = (conversation.metadata as Record<string, unknown>) || {};
      await this.conversationRepository.updateMetadata(conversationId, {
        ...existingMeta,
        dependencyInstall,
      });
    }

    if (conversation.gameId) {
      const game = await this.gameRepository.findById(conversation.gameId);
      const version = game
        ? await this.gameVersionRepository.findLatestActiveByGameId(conversation.gameId)
        : null;

      if (version) {
        const gameFiles = SessionManager.getGameFiles(version.files);
        if (Object.keys(gameFiles).length > 0) {
          await writeGameFiles(sandbox, gameFiles);
        }
      }
    }

    logger.info("Sandbox hydrated", { conversationId, sandboxId: sandbox.sandboxId });
    return sandbox.sandboxId;
  }

  /**
   * Build an AgentSession by connecting to an existing sandbox and loading data from DB.
   * No side effects on the sandbox.
   */
  async buildSession(params: {
    conversationId: number;
    userId: string;
    sandboxId: string;
    gameRunner?: GameRunner;
  }): Promise<AgentSession> {
    const { conversationId, userId, sandboxId } = params;

    const conversation = await this.conversationRepository.findByIdOrThrow(conversationId);

    const sessionMetadata = LOOM_SESSION_METADATA_SCHEMA.parse(conversation.metadata || {});
    const conversationMetadata = CONVERSATION_METADATA_SCHEMA.safeParse(conversation.metadata);
    const sandbox = await this.sandboxService.connect(sandboxId);
    const messages = await this.loadMessages(conversationId);

    const remixContext =
      conversationMetadata.success &&
      conversationMetadata.data.entryPoint === "remix" &&
      conversationMetadata.data.baseRulebookName
        ? { baseGameName: conversationMetadata.data.baseRulebookName }
        : undefined;

    const rawMeta = (conversation.metadata || {}) as Record<string, unknown>;
    const pmHistory = Array.isArray(rawMeta.pmHistory) ? rawMeta.pmHistory : undefined;

    if (conversation.gameId) {
      const game = await this.gameRepository.findById(conversation.gameId);
      if (!game) {
        throw new Error(`Game not found: ${conversation.gameId}`);
      }

      const version = await this.gameVersionRepository.findLatestActiveByGameId(
        conversation.gameId,
      );
      if (!version) {
        throw new Error(`No active version for game: ${conversation.gameId}`);
      }

      const gameFiles = SessionManager.getGameFiles(version.files);

      const isInitialBuild = game.status === "building" && !game.publishedGameVersionId;
      const spec = isInitialBuild && version.spec ? (version.spec as string) : null;

      return {
        conversationId,
        gameId: conversation.gameId,
        gameSlug: game.slug,
        sandbox,
        messages,
        gameFiles,
        rulebook: null,
        userId,
        devMode: sessionMetadata.devMode || false,
        spec,
        pmHistory,
        remixContext,
        loomGameContentRepository: this.loomGameContentRepository,
        loomSearchService: this.loomSearchService,
        gameRunner: params.gameRunner,
        requestSnapshot: this.snapshotService.createRequester(conversationId),
        reportCapabilityGap: this.capabilityGapService.createReporter(
          conversation.publicId,
          conversation.gameId,
          userId,
        ),
        replaceSandbox: this.createSandboxReplacer(conversationId, sandboxId),
      };
    }

    return {
      conversationId,
      gameId: null,
      gameSlug: null,
      sandbox,
      messages,
      gameFiles: {},
      rulebook: null,
      userId,
      devMode: sessionMetadata.devMode || false,
      spec: null,
      pmHistory,
      remixContext,
      loomGameContentRepository: this.loomGameContentRepository,
      loomSearchService: this.loomSearchService,
      gameRunner: params.gameRunner,
      requestSnapshot: this.snapshotService.createRequester(conversationId),
      reportCapabilityGap: this.capabilityGapService.createReporter(
        conversation.publicId,
        null,
        userId,
      ),
      replaceSandbox: this.createSandboxReplacer(conversationId, sandboxId),
    };
  }

  private createSandboxReplacer(
    conversationId: number,
    oldSandboxId: string,
  ): (gameFiles: Record<string, string>) => Promise<ReplaceSandboxResult> {
    return async (gameFiles) => {
      const newSandbox = await this.sandboxService.connectOrCreate();

      let depsHealthy = true;
      try {
        await setupLoomSandbox(newSandbox);
      } catch (error) {
        if (error instanceof StaleDependenciesError) {
          depsHealthy = false;
        } else {
          throw error;
        }
      }

      // setupLoomSandbox skips the deps check if the sandbox was already set up
      // (e.g. pulled from pool). Explicitly verify deps to catch that case.
      if (depsHealthy) {
        const depCheck = await ensureDependenciesInstalled(newSandbox, "typecheck");
        if (depCheck !== null) {
          depsHealthy = false;
        }
      }

      if (Object.keys(gameFiles).length > 0) {
        await writeGameFiles(newSandbox, gameFiles);
      }

      await this.conversationRepository.updateSandboxId(conversationId, newSandbox.sandboxId);

      logger.info("Sandbox replaced", {
        conversationId,
        oldSandboxId,
        newSandboxId: newSandbox.sandboxId,
        depsHealthy,
      });

      return { sandbox: newSandbox, depsHealthy };
    };
  }

  private async ensureSandbox(conversationId: number): Promise<SandboxHandle> {
    const conversation = await this.conversationRepository.findByIdOrThrow(conversationId);

    const sandbox = await this.sandboxService.connectOrCreate(conversation.sandboxId);

    if (sandbox.sandboxId !== conversation.sandboxId) {
      await this.conversationRepository.updateSandboxId(conversationId, sandbox.sandboxId);
    }

    return sandbox;
  }

  /**
   * Reconstruct conversation history including tool calls.
   *
   * DB stores assistant text and tool calls as separate rows. This method
   * groups consecutive tool rows with their preceding assistant message so the
   * model sees the same assistant→tool-call→tool-result structure it would see
   * during an in-memory multi-turn run.
   */
  private async loadMessages(sessionId: number): Promise<DBMessage[]> {
    const dbMessages = await this.loomMessageRepository.findBySessionId(sessionId);

    const result: DBMessage[] = [];
    let pendingToolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];
    let pendingToolResults: Array<{ id: string; content: string }> = [];
    let lastAssistantIdx = -1;

    const flushPendingTools = () => {
      if (pendingToolCalls.length === 0) return;

      if (lastAssistantIdx >= 0) {
        const msg = result[lastAssistantIdx];
        msg.toolCalls = [...(msg.toolCalls || []), ...pendingToolCalls];
        msg.toolResults = [...(msg.toolResults || []), ...pendingToolResults];
      } else {
        // Tool calls with no preceding assistant text — create an empty assistant message
        result.push({
          role: "assistant",
          content: "",
          toolCalls: pendingToolCalls,
          toolResults: pendingToolResults,
        });
        lastAssistantIdx = result.length - 1;
      }

      pendingToolCalls = [];
      pendingToolResults = [];
    };

    for (const m of dbMessages) {
      if (m.role === "tool") {
        const toolCallId = `tc-${m.id}`;
        pendingToolCalls.push({
          id: toolCallId,
          name: m.toolName || "unknown",
          input: truncateToolInput((m.toolInput as Record<string, unknown>) || {}),
        });
        pendingToolResults.push({
          id: toolCallId,
          content: serializeToolOutput(m.toolOutput),
        });
        continue;
      }

      // Flush pending tool calls before processing the next non-tool message
      flushPendingTools();

      if (m.role === "assistant") {
        // Skip summarized messages - only raw (internal) messages go into agent context
        const rawMeta = m.metadata as { summarized?: boolean; fallback?: boolean } | null;
        if (rawMeta?.summarized || rawMeta?.fallback) {
          continue;
        }

        const metadata = m.metadata ? LOOM_MESSAGE_METADATA_SCHEMA.parse(m.metadata) : null;
        const hasContent = m.content && m.content.trim().length > 0;
        const hasToolCalls = metadata?.toolCalls && metadata.toolCalls.length > 0;
        const hasThinking = metadata?.thinking && metadata.thinking.trim().length > 0;

        if (!hasContent && !hasToolCalls && !hasThinking) {
          continue;
        }

        result.push({
          role: "assistant",
          content: m.content,
          timestamp: m.createdAt,
          toolCalls: metadata?.toolCalls,
          toolResults: metadata?.toolResults,
          thinking: metadata?.thinking,
          thinkingSignature: metadata?.thinkingSignature,
          usage: metadata?.usage,
          toolUsage: metadata?.toolUsage,
        });
        lastAssistantIdx = result.length - 1;
      } else {
        // user, system, attachment — reset assistant tracking
        lastAssistantIdx = -1;

        const dbMsg: DBMessage = {
          role: m.role as "user" | "system" | "attachment",
          content: m.content,
          timestamp: m.createdAt,
        };

        if (m.role === "user" && m.metadata) {
          const metadata = LOOM_MESSAGE_METADATA_SCHEMA.parse(m.metadata);
          if (metadata.images && metadata.images.length > 0) {
            const signedUrls = await Promise.all(
              metadata.images.map((img) => this.s3Service.signUrlIfS3(img.url)),
            );
            dbMsg.imageUrls = signedUrls.filter((url): url is string => url !== null);
          }
        }

        result.push(dbMsg);
      }
    }

    // Flush any remaining pending tool calls
    flushPendingTools();

    return result;
  }

  private static getGameFiles(files: unknown): Record<string, string> {
    return files && typeof files === "object" ? (files as Record<string, string>) : {};
  }
}
