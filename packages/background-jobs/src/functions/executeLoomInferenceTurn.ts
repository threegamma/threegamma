import { randomUUID } from "node:crypto";
import { parseToolResultData, readGameFiles } from "@fifth-door/agent-tools";
import {
  type GameRepository,
  type GameVersionRepository,
  UNTITLED_GAME_TITLE,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import {
  DEFAULT_LOOM_AGENT_EFFORT,
  DEFAULT_LOOM_AGENT_MODEL_KEY,
  LOOM_SDK_VERSION,
  type LoomAgentEffort,
  type LoomAgentModelKey,
} from "@fifth-door/loom";
import { LoomCompiler, serializeContentSchemas } from "@fifth-door/loom/compiler";
import {
  DenoTestGameRunner,
  type PersistedDenoTestRunnerSnapshot,
} from "@fifth-door/loom/runtime/DenoTestGameRunner";
import type { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import {
  type AgentResult,
  type AgentSession,
  createAgent,
  readDependencyInstallStatus,
  runAgent,
  SERIALIZED_TURN_RESULT_SCHEMA,
} from "@fifth-door/loom-agent";
import {
  ASSET_GENERATED_EVENT_DATA_SCHEMA,
  type ChannelEvent,
  COVER_ART_GENERATED_EVENT_DATA_SCHEMA,
  STYLE_REFERENCE_UPDATED_EVENT_DATA_SCHEMA,
  TOOL_RESULT_EVENT_DATA_SCHEMA,
  TOOL_START_EVENT_DATA_SCHEMA,
} from "@fifth-door/schemas";
import { extractS3Key, isS3Url, S3Service, slack } from "@fifth-door/utils";
import * as Sentry from "@sentry/node";
import { startSpan, withCurrent } from "braintrust";
import { NonRetriableError } from "inngest";
import { inngest } from "../client";
import { handleMarkBuilt } from "../tools";

function agentChannel(sessionId: string): string {
  return `agent:session:${sessionId}`;
}

/**
 * Keeps one runner per conversation so test-game sessions survive Inngest replay
 * between model turns. Sessions are still cleaned up when the job completes/fails.
 */
const sharedGameRunners = new Map<number, DenoTestGameRunner>();

function getOrCreateGameRunner(
  sessionId: number,
  denoPool: DenoPoolManager | undefined,
): DenoTestGameRunner | undefined {
  if (!denoPool) {
    return undefined;
  }
  const existing = sharedGameRunners.get(sessionId);
  if (existing) {
    return existing;
  }
  const runner = new DenoTestGameRunner(denoPool);
  sharedGameRunners.set(sessionId, runner);
  return runner;
}

function releaseGameRunner(sessionId: number): void {
  const runner = sharedGameRunners.get(sessionId);
  if (!runner) {
    return;
  }
  runner.destroyAll();
  sharedGameRunners.delete(sessionId);
}

const BRAINTRUST_ENVIRONMENT = process.env.NODE_ENV === "production" ? "production" : "development";

const USER_VISIBLE_EVENTS = new Set([
  "build_started",
  "build_stage",
  "build_complete",
  "build_status",
  "game_created",
  "game_ready",
  "game_test_start",
  "game_test_action",
  "game_test_input",
  "game_test_state_set",
  "game_test_rewind",
  "assets_updated",
  "cover_art_saved",
  "questions",
  "setup_match_parameters",
  "error",
  "done",
]);

const s3Service = new S3Service({
  region: process.env.AWS_REGION || "us-east-1",
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  bucket: process.env.AWS_S3_BUCKET || "",
});

export interface LoomAgentV2TurnEventData {
  sessionId: number;
  userId: string;
  userMessage: string;
  userMessageId: number;
  modelKey?: LoomAgentModelKey;
  effort?: LoomAgentEffort;
  disableThinking?: boolean;
  agentType?: string;
  gameId?: number | null;
}

export const executeLoomInferenceTurn = inngest.createFunction(
  {
    id: "execute-loom-agent-v2-turn",
    name: "Execute Loom Agent V2 Turn",
    retries: 4, // Retry transient provider/runtime failures so turns can resume
    concurrency: [{ limit: 1, key: "event.data.sessionId" }],
    timeouts: { start: "30s", finish: "30m" },
    cancelOn: [{ event: "loom.inference.cancel", match: "data.sessionId" }],
    onFailure: async ({ event: failureEvent, container }) => {
      const eventData = failureEvent.data.event.data as LoomAgentV2TurnEventData;
      const { sessionId, userMessageId } = eventData;
      const error = failureEvent.data.error;

      const { conversationRepository, loomTestSessionRepository, matchEventBroadcaster } =
        container.cradle;

      try {
        const conversation = await conversationRepository.findById(sessionId);
        const publicSessionId = conversation?.publicId;
        const metadata = conversation?.metadata as {
          lastError?: unknown;
          agentStatus?: string;
        } | null;

        if (metadata?.agentStatus === "idle") {
          logger.info("Session already cleaned up. Skipping onFailure.", { sessionId });
          return;
        }

        let detailedError: string;
        if (error instanceof Error) {
          detailedError = error.message;
        } else if (typeof error === "string") {
          detailedError = error;
        } else if (error && typeof error === "object") {
          const errObj = error as { message?: string; error?: string };
          detailedError = errObj.message || errObj.error || JSON.stringify(error);
        } else {
          detailedError = "Unknown error occurred";
        }

        logger.error(`Agent turn failed for session ${sessionId}`, {
          error: detailedError,
          userMessageId,
        });

        await conversationRepository.updateMetadata(sessionId, {
          ...((metadata as Record<string, unknown>) || {}),
          terminationReason: "error",
          terminatedAt: new Date().toISOString(),
        });

        const userFacingMessage = "Something went wrong. Please try again.";

        await conversationRepository.setLastError(sessionId, {
          message: userFacingMessage,
          lastUserMessageId: userMessageId,
          recoverable: true,
        });
        await conversationRepository.setAgentStatus(sessionId, "idle");
        if (publicSessionId) {
          await matchEventBroadcaster.publish(agentChannel(publicSessionId), {
            type: "error",
            data: { message: userFacingMessage },
          });
          await matchEventBroadcaster.publish(agentChannel(publicSessionId), { type: "done" });
        }
      } catch (cleanupError) {
        logger.error(`Failed to cleanup after error for session ${sessionId}:`, cleanupError);
      } finally {
        releaseGameRunner(sessionId);
        try {
          await loomTestSessionRepository.deleteBySessionId(sessionId);
        } catch {
          // Best-effort cleanup
        }
      }
    },
  },
  { event: "loom.inference.turn" },
  async ({ event, container, step }) => {
    const {
      sessionId,
      userId,
      userMessage,
      userMessageId,
      modelKey,
      effort,
      disableThinking,
      agentType,
    } = event.data as LoomAgentV2TurnEventData;

    const {
      assetRepository,
      conversationRepository,
      loomMessageRepository,
      loomTestSessionRepository,
      gameRepository,
      gameVersionRepository,
      userRepository,
      matchEventBroadcaster,
      modelPricesRepository,
      denoPool,
      sessionManager,
    } = container.cradle;

    const abortController = new AbortController();
    const conversation = await conversationRepository.findByIdOrThrow(sessionId);
    const channel = agentChannel(conversation.publicId);

    const sandboxId = await step.run("hydrate-sandbox", async () => {
      return sessionManager.hydrateSandbox(sessionId);
    });

    const hadExistingRunner = sharedGameRunners.has(sessionId);
    const gameRunner = getOrCreateGameRunner(sessionId, denoPool);

    let session = await sessionManager.buildSession({
      conversationId: sessionId,
      userId,
      sandboxId,
      gameRunner: gameRunner as AgentSession["gameRunner"],
    });

    if (gameRunner && !hadExistingRunner) {
      try {
        const persisted = await loomTestSessionRepository.getBySessionId(sessionId);
        if (persisted) {
          const snapshot = persisted.snapshot as unknown as PersistedDenoTestRunnerSnapshot;
          if (snapshot.sessions?.length > 0) {
            const files = await readGameFiles(session.sandbox);
            if (Object.keys(files).length > 0) {
              await gameRunner.restoreFromSnapshot(files, snapshot);
              logger.info("Restored test sessions from database", {
                sessionId,
                sessionCount: snapshot.sessions.length,
              });
            }
          }
        }
      } catch (err) {
        logger.warn("Failed to restore test sessions — agent will start fresh", {
          sessionId,
          err,
        });
      }
    }

    if (session.gameId) {
      session.getStyleReference = async (): Promise<string | null> => {
        const game = await gameRepository.findById(session.gameId!);
        if (!game?.styleReferenceUrl) return null;
        if (!isS3Url(game.styleReferenceUrl)) return null;
        const key = extractS3Key(game.styleReferenceUrl);
        const dataUrl = await s3Service.downloadAsDataUrl(key);
        if (!dataUrl) return null;
        return dataUrl.replace(/^data:[^;]+;base64,/, "");
      };

      session.getPersistedAssetSlugs = async (gameId: number): Promise<Set<string>> => {
        const version = await gameVersionRepository.findLatestActiveByGameId(gameId);
        if (!version) return new Set();
        const assets = await assetRepository.getAssetsForGameVersion(version.id);
        return new Set(assets.map((a) => a.slug));
      };

      session.getAssetBase64 = async (slug: string): Promise<string | null> => {
        const asset = await assetRepository.findBySlug(session.gameId!, slug);
        if (!asset?.url) return null;
        if (!isS3Url(asset.url)) return null;
        const key = extractS3Key(asset.url);
        const dataUrl = await s3Service.downloadAsDataUrl(key);
        if (!dataUrl) return null;
        return dataUrl.replace(/^data:[^;]+;base64,/, "");
      };
    }

    const selectedModelKey = modelKey || DEFAULT_LOOM_AGENT_MODEL_KEY;
    const selectedEffort = effort || DEFAULT_LOOM_AGENT_EFFORT;
    const shouldDisableThinking = disableThinking === true;

    // Build stage tracking — forward-only progress within a build
    type BuildStage = "researching" | "building" | "testing" | "ready";
    const BUILD_STAGE_ORDER: BuildStage[] = ["researching", "building", "testing", "ready"];
    const RESEARCH_TOOLS = new Set(["search", "readFile", "listFiles", "grep", "brainstorm"]);
    let currentBuildStage: BuildStage | null = null;

    const advanceBuildStage = async (newStage: BuildStage) => {
      const currentIdx = currentBuildStage ? BUILD_STAGE_ORDER.indexOf(currentBuildStage) : -1;
      const newIdx = BUILD_STAGE_ORDER.indexOf(newStage);
      if (newIdx <= currentIdx) return;
      currentBuildStage = newStage;
      await matchEventBroadcaster.publish(channel, {
        type: "build_stage",
        data: { stage: currentBuildStage },
      });
      if (buildProgressMessageId) {
        const existing = await loomMessageRepository.findById(buildProgressMessageId);
        if (existing) {
          await loomMessageRepository.updateMetadata(buildProgressMessageId, {
            ...(existing.metadata as Record<string, unknown>),
            buildProgress: {
              ...((existing.metadata as Record<string, unknown>)?.buildProgress as
                | Record<string, unknown>
                | undefined),
              stage: currentBuildStage,
            },
          });
        }
      }
    };

    let codeWorkActive = false;
    let buildProgressMessageId: number | null = null;
    if (session.gameId) {
      const game = await gameRepository.findById(session.gameId);
      codeWorkActive = game?.status === "building";
      if (codeWorkActive) {
        const msgs = await loomMessageRepository.findBySessionId(sessionId);
        const progressMsg = [...msgs].reverse().find((m) => {
          if (m.role !== "assistant") return false;
          const bp = (m.metadata as Record<string, unknown> | null)?.buildProgress as
            | { completed?: boolean }
            | undefined;
          return bp != null && !bp.completed;
        });
        if (progressMsg) {
          buildProgressMessageId = progressMsg.id;
          const persistedStage = (
            (progressMsg.metadata as Record<string, unknown> | null)?.buildProgress as
              | { stage?: BuildStage }
              | undefined
          )?.stage;
          await matchEventBroadcaster.publish(channel, {
            type: "build_stage",
            data: { stage: persistedStage ?? "researching" },
          });
          currentBuildStage = persistedStage ?? "researching";
        }
      }
    }

    let bufferedAssistantText = "";
    let assistantFlushPromise: Promise<number | null> | null = null;

    const flushBufferedAssistantText = async (): Promise<number | null> => {
      if (assistantFlushPromise) {
        return assistantFlushPromise;
      }

      const text = bufferedAssistantText;
      bufferedAssistantText = "";

      if (!text.trim()) {
        return null;
      }

      assistantFlushPromise = (async (): Promise<number | null> => {
        try {
          const msg = await loomMessageRepository.create({
            sessionId,
            role: "assistant",
            content: text,
            metadata: { internal: codeWorkActive },
          });
          return msg.id;
        } finally {
          assistantFlushPromise = null;
        }
      })();

      return assistantFlushPromise;
    };

    const jobSpanParent = (await step.run("braintrust-job-span", async () => {
      const jobSpan = startSpan({
        name: "loom.inference.job",
        type: "task",
        event: {
          input: {
            sessionId,
            userMessageId,
            userMessage,
            modelKey: selectedModelKey,
            effort: selectedEffort,
            disableThinking: shouldDisableThinking,
          },
          metadata: {
            sessionId: conversation.publicId,
            userId,
            gameId: session.gameId || null,
            environment: BRAINTRUST_ENVIRONMENT,
          },
        },
      });

      const parentInfo = await jobSpan.export();
      jobSpan.end();
      return parentInfo;
    })) as string;

    let turnOffset = 0;
    const runTurnInInngestStep = async <T>(
      turnNumber: number,
      fn: () => Promise<T>,
    ): Promise<T> => {
      const stepTurn = turnOffset + turnNumber;
      const result = await step.ai.wrap(`agent-turn-${stepTurn}`, async () => {
        const heartbeatInterval = setInterval(async () => {
          try {
            await conversationRepository.setAgentStatus(sessionId, "processing", userMessageId);
          } catch (err) {
            logger.warn("Turn heartbeat failed", { sessionId, turnNumber: stepTurn, err });
          }
        }, 30_000);

        try {
          await conversationRepository.setAgentStatus(sessionId, "processing", userMessageId);
        } catch (err) {
          logger.warn("Turn status refresh failed", { sessionId, turnNumber: stepTurn, err });
        }

        const turnSpan = startSpan({
          name: `loom.inference.turn-${stepTurn}`,
          type: "task",
          parent: jobSpanParent,
          event: {
            input: { turnNumber: stepTurn },
            metadata: { sessionId: conversation.publicId, environment: BRAINTRUST_ENVIRONMENT },
          },
        });

        try {
          const turnResult = await withCurrent(turnSpan, fn);

          // Inngest replays function state between steps, so flush in-memory
          // persistence buffers before the step completes.
          await flushBufferedAssistantText();
          await flushImageUsage();

          if (session.gameId && codeWorkActive) {
            await syncGameFilesForTurn(
              session.gameId,
              session,
              gameVersionRepository,
              gameRepository,
            );
          }

          if (gameRunner) {
            try {
              const snapshot = gameRunner.exportSnapshot();
              if (snapshot.sessions.length > 0) {
                await loomTestSessionRepository.upsert(
                  sessionId,
                  snapshot as unknown as Record<string, unknown>,
                );
              } else {
                await loomTestSessionRepository.deleteBySessionId(sessionId);
              }
            } catch (err) {
              logger.warn("Failed to persist test session snapshot", { sessionId, err });
            }
          }

          const parsed = SERIALIZED_TURN_RESULT_SCHEMA.parse(turnResult);
          const output: Record<string, unknown> = {
            success: true,
            toolCallCount: parsed.toolCallCount,
            textLength: parsed.text.length,
            ...(parsed.finishReason && { finishReason: parsed.finishReason }),
            ...(parsed.toolNames.length > 0 && { toolNames: parsed.toolNames }),
          };

          if (parsed.usage) {
            turnSpan.log({
              output,
              metrics: {
                toolCalls: parsed.toolCallCount,
                inputTokens: parsed.usage.inputTokens,
                outputTokens: parsed.usage.outputTokens,
                totalTokens: parsed.usage.totalTokens,
                cacheReadTokens: parsed.usage.cacheReadTokens,
                cacheWriteTokens: parsed.usage.cacheWriteTokens,
                reasoningTokens: parsed.usage.reasoningTokens,
              },
            });
          } else {
            turnSpan.log({ output });
          }
          return turnResult;
        } catch (error) {
          turnSpan.log({ error: error instanceof Error ? error.message : String(error) });
          throw error;
        } finally {
          clearInterval(heartbeatInterval);
          turnSpan.end();
        }
      });

      return result as T;
    };

    let imageGenerationCount = 0;
    const imageUsageByModel: Record<
      string,
      { inputTokens: number; outputTokens: number; totalTokens: number; cost: number }
    > = {};

    const flushImageUsage = async () => {
      if (imageGenerationCount === 0) return;
      const msgs = await loomMessageRepository.findBySessionId(sessionId);
      const lastMsg = msgs[msgs.length - 1];
      if (!lastMsg) return;

      const existingMeta = (lastMsg.metadata as Record<string, unknown>) || {};
      const prev = existingMeta.imageUsage as
        | {
            count: number;
            inputTokens: number;
            outputTokens: number;
            totalTokens: number;
            cost?: number;
          }
        | undefined;

      let totalInputTokens = prev?.inputTokens ?? 0;
      let totalOutputTokens = prev?.outputTokens ?? 0;
      let totalTotalTokens = prev?.totalTokens ?? 0;
      let totalCost = prev?.cost ?? 0;
      const modelPrices = await modelPricesRepository.findAll();
      for (const [mk, u] of Object.entries(imageUsageByModel)) {
        totalInputTokens += u.inputTokens;
        totalOutputTokens += u.outputTokens;
        totalTotalTokens += u.totalTokens;
        if (u.cost > 0) {
          totalCost += u.cost;
        } else {
          const price = modelPrices.find((p) => p.modelKey === mk);
          if (price) {
            totalCost +=
              (u.inputTokens / 1_000_000) * Number(price.input) +
              (u.outputTokens / 1_000_000) * Number(price.output);
          }
        }
      }

      await loomMessageRepository.updateMetadata(lastMsg.id, {
        ...existingMeta,
        imageUsage: {
          count: (prev?.count ?? 0) + imageGenerationCount,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          totalTokens: totalTotalTokens,
          ...(totalCost > 0 && { cost: totalCost }),
        },
      });

      imageGenerationCount = 0;
      for (const key of Object.keys(imageUsageByModel)) {
        delete imageUsageByModel[key];
      }
    };

    let lastToolUseStartTimestamp: string | null = null;

    const onAgentEvent = async (evt: ChannelEvent) => {
      const d = (evt.data || {}) as Record<string, unknown>;

      if (evt.type === "tool_use_start") {
        lastToolUseStartTimestamp = evt.timestamp;
      }

      if (evt.type === "text") {
        const content = d.content;
        if (typeof content === "string" && content.length > 0) {
          bufferedAssistantText += content;
          if (session.devMode) {
            await matchEventBroadcaster.publish(channel, {
              type: "text",
              data: { content },
            });
          }
        }
        return;
      }

      // Lifecycle tool handlers — parse at boundary for typed data
      if (evt.type === "tool_result") {
        const data = TOOL_RESULT_EVENT_DATA_SCHEMA.parse(evt.data);
        if (data.name === "startBuilding" && data.success) {
          if (session.gameId) {
            await gameRepository.transitionToBuilding(session.gameId);
            await matchEventBroadcaster.publish(channel, {
              type: "build_status",
              data: { status: "building" },
            });
            logger.info("Game transitioned to building", {
              gameId: session.gameId,
              sessionId,
            });
          }

          const startBuildingData = parseToolResultData("startBuilding", data.result);

          if (startBuildingData?.spec && session.gameId) {
            const spec = startBuildingData.spec;
            const gameIdForSpec = session.gameId;
            gameVersionRepository
              .hasSpecForGame(gameIdForSpec)
              .then(async (hasSpec) => {
                if (hasSpec) {
                  logger.info("Spec already exists for game, skipping save and notification", {
                    gameId: gameIdForSpec,
                  });
                  return;
                }
                const version = await gameVersionRepository.findLatestActiveByGameId(gameIdForSpec);
                if (version) {
                  await gameVersionRepository.updateVersion(version.id, { spec });
                  logger.info("Spec persisted from startBuilding", {
                    gameId: gameIdForSpec,
                    versionId: version.id,
                  });
                }
                const userMessages = session.messages
                  .filter(
                    (m): m is { role: "user"; content: string } =>
                      m.role === "user" &&
                      typeof m.content === "string" &&
                      m.content.trim().length > 0,
                  )
                  .map((m) => m.content);
                const specUser = await userRepository.findById(userId);
                await slack.notifyGameSpecGenerated({
                  spec,
                  gameId: gameIdForSpec,
                  sessionId,
                  sessionPublicId: conversation.publicId,
                  userMessages,
                  userName: specUser?.username ?? specUser?.name ?? userId,
                  userEmail: specUser?.email ?? "",
                });
              })
              .catch((err) => {
                logger.warn("Failed to persist spec", {
                  gameId: gameIdForSpec,
                  error: err instanceof Error ? err.message : String(err),
                });
              });
          }
        }
        if (data.name === "markBuilt" && data.success) {
          codeWorkActive = false;
          logger.info("markBuilt tool succeeded, running handleMarkBuilt", {
            sessionId,
            gameId: session.gameId,
            messageId: data.messageId,
          });
          await handleMarkBuilt(data, {
            session,
            sessionId,
            publicSessionId: conversation.publicId,
            channel,
            buildProgressMessageId,
            advanceBuildStage,
            saveGameFilesOnReady: (gameId: number) =>
              saveGameFilesOnReady(gameId, session, gameVersionRepository, gameRepository),
            gameRepository,
            gameVersionRepository,
            userRepository,
            loomMessageRepository,
            matchEventBroadcaster,
          });
        }
      }

      // Build stage tracking — granular progress within a build
      if (evt.type === "tool_start") {
        const data = TOOL_START_EVENT_DATA_SCHEMA.parse(evt.data);
        const toolName = data.name;

        if (toolName === "startBuilding" && !buildProgressMessageId) {
          const acknowledgment =
            typeof data.input?.acknowledgment === "string" ? data.input.acknowledgment : null;
          if (acknowledgment) {
            const isEdit = session.gameId
              ? await gameRepository.hasCompletedBuild(session.gameId)
              : false;
            const isRemix = session.remixContext != null;
            await loomMessageRepository.create({
              sessionId,
              role: "assistant",
              content: acknowledgment,
            });
            const progressMsg = await loomMessageRepository.create({
              sessionId,
              role: "assistant",
              content: "",
              metadata: {
                buildProgress: { isEdit, isRemix, completed: false, stage: "researching" },
              },
            });
            buildProgressMessageId = progressMsg.id;
            await matchEventBroadcaster.publish(channel, {
              type: "build_started",
              data: { acknowledgment, isEdit, isRemix },
            });
          }
        }

        if (RESEARCH_TOOLS.has(toolName)) {
          await advanceBuildStage("researching");
        } else if (
          toolName === "writeFile" ||
          toolName === "editFile" ||
          toolName === "compile" ||
          toolName === "lint"
        ) {
          await advanceBuildStage("building");
        } else if (toolName === "startTestGame") {
          await advanceBuildStage("testing");
        }
      }

      if (evt.type === "asset_generated" && session.gameId) {
        const parsed = ASSET_GENERATED_EVENT_DATA_SCHEMA.safeParse(evt.data);
        if (parsed.success && parsed.data.base64) {
          const { base64, slug, category, transparent } = parsed.data;
          try {
            const version = await gameVersionRepository.findLatestActiveByGameId(session.gameId);
            if (!version) {
              logger.warn("No active version for asset persistence", {
                sessionId,
                gameId: session.gameId,
              });
            } else {
              const key = s3Service.generateVersionedAssetKey(session.gameId, slug, "png");
              const buffer = Buffer.from(base64, "base64");
              const assetUrl = await s3Service.uploadFile(key, buffer, "image/png");

              await assetRepository.createAsset(
                session.gameId,
                version.id,
                slug,
                assetUrl,
                "image/png",
                "image",
                category,
                transparent ?? false,
              );

              const game = await gameRepository.findById(session.gameId);
              if (game && !game.styleReferenceUrl) {
                await gameRepository.updateGameMetadata(session.gameId, {
                  styleReferenceUrl: assetUrl,
                });
              }

              const signedUrl = await s3Service.signUrlIfS3(assetUrl);
              await matchEventBroadcaster.publish(channel, {
                type: "assets_updated",
                data: { assets: { [slug]: signedUrl } },
              });

              imageGenerationCount++;
              if (parsed.data.usage) {
                for (const u of parsed.data.usage) {
                  if (!imageUsageByModel[u.modelKey]) {
                    imageUsageByModel[u.modelKey] = {
                      inputTokens: 0,
                      outputTokens: 0,
                      totalTokens: 0,
                      cost: 0,
                    };
                  }
                  const entry = imageUsageByModel[u.modelKey];
                  entry.inputTokens += u.inputTokens;
                  entry.outputTokens += u.outputTokens;
                  entry.totalTokens += u.totalTokens;
                  if (u.cost != null) entry.cost += u.cost;
                }
              }
              logger.info("Asset generated and saved", {
                sessionId,
                gameId: session.gameId,
                slug,
                category,
              });
            }
          } catch (error) {
            logger.error("Failed to save generated asset", {
              error,
              sessionId,
              gameId: session.gameId,
              slug: parsed.data.slug,
            });
          }
          return;
        }
      }

      if (evt.type === "cover_art_generated" && session.gameId) {
        const parsed = COVER_ART_GENERATED_EVENT_DATA_SCHEMA.safeParse(evt.data);
        if (parsed.success && parsed.data.base64) {
          const base64 = parsed.data.base64;
          try {
            logger.info("Uploading generated cover art", {
              sessionId,
              gameId: session.gameId,
            });
            const key = `games/${session.gameId}/cover-${randomUUID()}.png`;
            const buffer = Buffer.from(base64, "base64");
            const coverUrl = await s3Service.uploadFile(key, buffer, "image/png");

            await gameRepository.updateGameMetadata(session.gameId, {
              coverImageUrl: coverUrl,
              ...(parsed.data.chromeColor ? { chromeColor: parsed.data.chromeColor } : {}),
            });

            await loomMessageRepository.create({
              sessionId,
              role: "assistant",
              content: "",
              metadata: { imageUrl: coverUrl },
            });

            imageGenerationCount++;
            if (parsed.data.usage) {
              for (const u of parsed.data.usage) {
                if (!imageUsageByModel[u.modelKey]) {
                  imageUsageByModel[u.modelKey] = {
                    inputTokens: 0,
                    outputTokens: 0,
                    totalTokens: 0,
                    cost: 0,
                  };
                }
                const entry = imageUsageByModel[u.modelKey];
                entry.inputTokens += u.inputTokens;
                entry.outputTokens += u.outputTokens;
                entry.totalTokens += u.totalTokens;
                if (u.cost != null) entry.cost += u.cost;
              }
            }
            const signedCoverUrl = await s3Service.signUrlIfS3(coverUrl);
            await matchEventBroadcaster.publish(channel, {
              type: "cover_art_saved",
              data: { coverImageUrl: signedCoverUrl },
            });
          } catch (error) {
            logger.error("Failed to save cover art", {
              error,
              sessionId,
              gameId: session.gameId,
            });
            await matchEventBroadcaster.publish(channel, {
              type: evt.type,
              data: evt.data,
            });
          }
          return;
        }
      }

      if (evt.type === "style_reference_updated" && session.gameId) {
        const parsed = STYLE_REFERENCE_UPDATED_EVENT_DATA_SCHEMA.safeParse(evt.data);
        if (parsed.success) {
          try {
            if (parsed.data.clear) {
              await gameRepository.updateGameMetadata(session.gameId, {
                styleReferenceUrl: null,
              });
              logger.info("Style reference cleared", {
                sessionId,
                gameId: session.gameId,
              });
            } else if (parsed.data.base64) {
              const key = `games/${session.gameId}/style-ref-${randomUUID()}.png`;
              const buffer = Buffer.from(parsed.data.base64, "base64");
              const refUrl = await s3Service.uploadFile(key, buffer, "image/png");

              await gameRepository.updateGameMetadata(session.gameId, {
                styleReferenceUrl: refUrl,
              });
              logger.info("Style reference updated", {
                sessionId,
                gameId: session.gameId,
              });
            }
          } catch (error) {
            logger.error("Failed to update style reference", {
              error,
              sessionId,
              gameId: session.gameId,
            });
          }
          return;
        }
      }

      // In user mode, only publish whitelisted event types.
      // Dev mode publishes everything for full visibility.
      if (!session.devMode && !USER_VISIBLE_EVENTS.has(evt.type)) {
        return;
      }

      await matchEventBroadcaster.publish(channel, {
        type: evt.type,
        data: evt.data,
      });
    };

    const onAgentToolMessage = async (toolName: string, input: unknown) => {
      await flushBufferedAssistantText();
      if (toolName === "startBuilding") {
        codeWorkActive = true;
      }
      const streamingStartedAt = lastToolUseStartTimestamp;
      lastToolUseStartTimestamp = null;
      const toolMessage = await loomMessageRepository.createToolCall({
        sessionId,
        toolName,
        toolInput: (input as Record<string, unknown>) || {},
        userMessage: (input as Record<string, unknown>)?.debugMessage as string | undefined,
        internal: true,
        streamingStartedAt: streamingStartedAt ?? undefined,
      });
      return toolMessage.id;
    };

    const onAgentToolResult = async (messageId: number, output: unknown) => {
      await loomMessageRepository.updateToolOutput(messageId, output as Record<string, unknown>);
    };

    async function replaceSandboxAndRetry(previousTurnCount: number): Promise<AgentResult> {
      const {
        sandboxId: newSandboxId,
        depsHealthy,
        previousTurns,
      } = await step.run("replace-sandbox", async () => {
        if (!session.replaceSandbox) {
          throw new NonRetriableError("Sandbox replacement not available for this session");
        }
        const gameFiles = await readGameFiles(session.sandbox);
        const result = await session.replaceSandbox(gameFiles);
        return {
          sandboxId: result.sandbox.sandboxId,
          depsHealthy: result.depsHealthy,
          previousTurns: previousTurnCount,
        };
      });

      if (!depsHealthy) {
        return {
          text: "",
          steps: [],
          usage: {},
          fatalError:
            "Build environment is temporarily unavailable due to an infrastructure issue.",
        };
      }

      turnOffset = previousTurns;

      session = await sessionManager.buildSession({
        conversationId: sessionId,
        userId,
        sandboxId: newSandboxId,
        gameRunner: gameRunner as AgentSession["gameRunner"],
      });

      const retryAgentName = agentType || process.env.LOOM_AGENT;
      const retryAgent = retryAgentName ? createAgent(retryAgentName, agentConfig) : undefined;

      return runAgent({
        session,
        ...(retryAgent
          ? { agent: retryAgent }
          : {
              modelKey: selectedModelKey,
              effort: selectedEffort,
              disableThinking: shouldDisableThinking,
            }),
        signal: abortController.signal,
        runTurn: runTurnInInngestStep,
        onEvent: onAgentEvent,
        onToolMessage: onAgentToolMessage,
        onToolResult: onAgentToolResult,
      });
    }

    const agentConfig: Record<string, unknown> = {
      modelKey: selectedModelKey,
      effort: selectedEffort,
      disableThinking: shouldDisableThinking,
      // OrchestratedAgent-only: persist the PM's spec to the game version
      persistPlan: async (plan: string) => {
        if (!session.gameId) return;
        const version = await gameVersionRepository.findLatestActiveByGameId(session.gameId);
        if (version) {
          await gameVersionRepository.updateVersion(version.id, { spec: plan });
          logger.info("PM plan persisted to game version", {
            gameId: session.gameId,
            versionId: version.id,
          });
        }
      },
      // OrchestratedAgent-only: persist the PM's conversation history to conversation metadata
      persistPmHistory: async (history: unknown[]) => {
        const conv = await conversationRepository.findById(sessionId);
        const existingMeta = (conv?.metadata as Record<string, unknown>) || {};
        await conversationRepository.updateMetadata(sessionId, {
          ...existingMeta,
          pmHistory: history,
        });
      },
    };

    try {
      const agentName = agentType || process.env.LOOM_AGENT;
      const customAgent = agentName ? createAgent(agentName, agentConfig) : undefined;

      const agentResult = await runAgent({
        session,
        ...(customAgent
          ? { agent: customAgent }
          : {
              modelKey: selectedModelKey,
              effort: selectedEffort,
              disableThinking: shouldDisableThinking,
            }),
        signal: abortController.signal,
        runTurn: runTurnInInngestStep,
        onEvent: onAgentEvent,
        onToolMessage: onAgentToolMessage,
        onToolResult: onAgentToolResult,
      });

      const finalResult = agentResult.needsSandboxReplacement
        ? await replaceSandboxAndRetry(agentResult.steps.length + 1)
        : agentResult;

      if (finalResult.fatalError) {
        Sentry.captureMessage("Agent turn terminated by infrastructure error", {
          level: "error",
          extra: { sessionId, fatalError: finalResult.fatalError },
        });
        logger.error("Agent turn terminated by infrastructure error. Logged to Sentry.", {
          sessionId,
          fatalError: finalResult.fatalError,
        });
        throw new NonRetriableError(finalResult.fatalError);
      }

      await flushBufferedAssistantText();
      await flushImageUsage();

      // Persist usage to the last message in this session
      // Note: We query for the last message because Inngest step replay may skip callbacks
      if (finalResult.usage) {
        const messages = await loomMessageRepository.findBySessionId(sessionId);
        const lastMsg = messages[messages.length - 1];
        if (lastMsg) {
          const existingMeta = (lastMsg.metadata as Record<string, unknown>) || {};
          // Skip if usage already attached (idempotency for Inngest replays)
          if (!existingMeta.usage) {
            const usage = finalResult.usage as {
              inputTokens?: number;
              outputTokens?: number;
              totalTokens?: number;
              cacheReadTokens?: number;
              cacheWriteTokens?: number;
            };
            await loomMessageRepository.updateMetadata(lastMsg.id, {
              ...existingMeta,
              usage: {
                promptTokens: usage.inputTokens ?? 0,
                completionTokens: usage.outputTokens ?? 0,
                totalTokens: usage.totalTokens ?? 0,
                promptCachedTokens: usage.cacheReadTokens ?? 0,
                promptCacheCreationTokens: usage.cacheWriteTokens ?? 0,
                modelKey: modelKey ?? DEFAULT_LOOM_AGENT_MODEL_KEY,
              },
            });
          }
        }
      }

      // Sync dependency install status from sandbox, clear error state
      const dependencyInstall = await readDependencyInstallStatus(session.sandbox);
      const updatedConversation = await conversationRepository.findById(sessionId);
      const existingMeta = (updatedConversation?.metadata as Record<string, unknown>) || {};
      await conversationRepository.updateMetadata(sessionId, {
        ...existingMeta,
        ...(dependencyInstall ? { dependencyInstall } : {}),
        lastError: undefined,
        terminationReason: undefined,
        terminatedAt: undefined,
      });
      await conversationRepository.setAgentStatus(sessionId, "idle");
      await matchEventBroadcaster.publish(channel, { type: "done" });

      logger.info(`Agent turn completed for session ${sessionId}`, {
        steps: finalResult.steps.length,
        usage: finalResult.usage,
      });

      return { success: true, sessionId };
    } catch (error) {
      try {
        await flushBufferedAssistantText();
      } catch (flushError) {
        logger.warn("Failed to flush buffered assistant text after error", {
          sessionId,
          flushError,
        });
      }
      try {
        await flushImageUsage();
      } catch {
        // Best-effort
      }

      // Cancellation cleanup (finish timeout, cancelOn) is handled by cleanupCancelledTurn
      throw error;
    } finally {
      releaseGameRunner(sessionId);
      try {
        await loomTestSessionRepository.deleteBySessionId(sessionId);
      } catch {
        // Best-effort cleanup
      }
    }
  },
);

/**
 * Save game files to the database when the game is marked ready.
 * Also extracts metadata from the compiled game manifest to update the game record.
 */
async function saveGameFilesOnReady(
  gameId: number,
  session: AgentSession,
  gameVersionRepository: GameVersionRepository,
  gameRepository: GameRepository,
): Promise<void> {
  const game = await gameRepository.findById(gameId);
  const version = await gameVersionRepository.ensureDraftVersion(
    gameId,
    game?.publishedGameVersionId ?? null,
  );
  if (!version) {
    logger.warn("No active version found when saving game files", { gameId });
    return;
  }

  const files = await readGameFiles(session.sandbox);
  const bundles = await buildGameBundles(session);
  Object.assign(files, bundles);
  await gameVersionRepository.updateVersion(version.id, { files, sdkVersion: LOOM_SDK_VERSION });
  logger.info("Game files saved to database", {
    gameId,
    fileCount: Object.keys(files).length,
    sdkVersion: LOOM_SDK_VERSION,
  });

  try {
    const compiler = new LoomCompiler();
    const compileResult = await compiler.compile({ files });
    const manifest = compileResult.game.manifest;
    const serialized = serializeContentSchemas(manifest);

    const isUntitled = !game || game.title === UNTITLED_GAME_TITLE;

    await gameRepository.updateGameMetadata(gameId, {
      ...(isUntitled && { title: manifest.name }),
      manifest: {
        ...serialized,
        leaderboardMode: manifest.leaderboardMode ?? "none",
        playStyle: manifest.playStyle ?? "standard",
      },
    });

    logger.info("Game metadata updated from manifest", {
      gameId,
      title: manifest.name,
      minPlayers: manifest.minPlayers,
      maxPlayers: manifest.maxPlayers,
    });
  } catch (err) {
    logger.warn("Failed to extract/update game metadata from manifest", { gameId, err });
  }
}

async function syncGameFilesForTurn(
  gameId: number,
  session: AgentSession,
  gameVersionRepository: GameVersionRepository,
  gameRepository: GameRepository,
): Promise<void> {
  try {
    const game = await gameRepository.findById(gameId);
    const version = await gameVersionRepository.ensureDraftVersion(
      gameId,
      game?.publishedGameVersionId ?? null,
    );
    if (!version) {
      return;
    }

    const files = await readGameFiles(session.sandbox);
    if (Object.keys(files).length === 0) {
      return;
    }

    const existingFiles = (version.files as Record<string, string> | null) ?? {};
    const distFiles = Object.fromEntries(
      Object.entries(existingFiles).filter(([filePath]) => filePath.startsWith("dist/")),
    );

    await gameVersionRepository.updateVersion(version.id, {
      files: {
        ...files,
        ...distFiles,
      },
      sdkVersion: LOOM_SDK_VERSION,
    });
  } catch (err) {
    logger.warn("Failed to sync game files during turn", { gameId, err });
  }
}

const GAME_DIR = "/home/user/workspace/game";

async function buildGameBundles(session: AgentSession): Promise<Record<string, string>> {
  const buildCommand = `cd ${GAME_DIR} && pnpm run build`;

  const result = await session.sandbox.executeCommand(buildCommand);
  if (result.exitCode !== 0) {
    logger.error("Build failed", { stderr: result.stderr, stdout: result.stdout });
    throw new Error(`Build failed: ${result.stderr || result.stdout}`);
  }

  const bundles: Record<string, string> = {};
  bundles["dist/server/index.js"] = await session.sandbox.readFile(
    `${GAME_DIR}/dist/server/index.js`,
  );
  bundles["dist/client/index.js"] = await session.sandbox.readFile(
    `${GAME_DIR}/dist/client/index.js`,
  );
  bundles["dist/client/styles.css"] = await session.sandbox.readFile(
    `${GAME_DIR}/dist/client/styles.css`,
  );

  logger.info("Game bundles built", { bundleCount: Object.keys(bundles).length });
  return bundles;
}
