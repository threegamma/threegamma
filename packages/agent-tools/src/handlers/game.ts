import { logger } from "@fifth-door/logger";
import type { GameManifest } from "@fifth-door/loom";
import { readGameFiles } from "../sandbox";
import type {
  GetHistoryInput,
  GetHistoryResultData,
  MarkBuiltInput,
  MarkBuiltResultData,
  ObserveGameInput,
  ObserveGameResultData,
  QueueRandomInput,
  QueueRandomResultData,
  RefreshPreviewInput,
  RewindToTurnInput,
  RewindToTurnResultData,
  SetGameStateInput,
  SetGameStateResultData,
  SetTestDateInput,
  SnapshotInput,
  SnapshotResultData,
  StartBuildingInput,
  StartBuildingResultData,
  StartTestGameInput,
  StartTestGameResultData,
  TakeActionInput,
  TakeActionResultData,
} from "../schemas/game";
import type { ContentData, GameRunner, ToolContext, ToolResult } from "../types";
import { FatalToolError, StaleDependenciesError } from "../types";
import { compile, lint } from "./compile";

function getMissingAssetSlugs(
  manifest: GameManifest | undefined,
  persistedSlugs: Set<string>,
): string[] {
  const declaredImages = manifest?.assets?.images ?? {};
  const declaredSlugs = Object.keys(declaredImages);
  return declaredSlugs.filter((slug) => !persistedSlugs.has(slug));
}

function getRunner(ctx: ToolContext): GameRunner {
  if (!ctx.gameRunner) {
    throw new Error("Game runner not available. Game testing requires the Deno sidecar.");
  }
  return ctx.gameRunner;
}

async function prefetchContentData(ctx: ToolContext): Promise<ContentData | undefined> {
  if (!ctx.gameId || !ctx.loomGameContentRepository) {
    return undefined;
  }
  try {
    const rows = await ctx.loomGameContentRepository.listAll(ctx.gameId);
    if (!rows.length) return undefined;
    return {
      rows: rows.map((r) => ({
        contentType: r.contentType,
        key: r.key,
        data: r.content,
      })),
    };
  } catch {
    return undefined;
  }
}

const TEST_START_TIMEOUT_MS = 30_000;

export async function startTestGame(
  input: StartTestGameInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const gameFiles = await readGameFiles(ctx.sandbox);
    if (Object.keys(gameFiles).length === 0) {
      return {
        success: false,
        message: "No game files found in sandbox. Write your game code first.",
      };
    }

    const runner = getRunner(ctx);
    const contentData = await prefetchContentData(ctx);

    const { sessionId, observation } = await Promise.race([
      runner.createSession(gameFiles, input.players, contentData ? { contentData } : undefined),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error("Test game start timed out after 30s — check for issues in setup/onEnter"),
            ),
          TEST_START_TIMEOUT_MS,
        ),
      ),
    ]);

    return {
      success: true,
      message: `Test game started with session ${sessionId}`,
      data: { sessionId, observation } satisfies StartTestGameResultData,
      gameTestEvent: {
        type: "game_test_start",
        data: { sessionId, players: input.players, observation },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Error starting test game: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function observeGame(input: ObserveGameInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    const observation = await runner.observe(input.sessionId, input.playerId);
    return {
      success: true,
      message: "Game state observed",
      data: { observation } satisfies ObserveGameResultData,
      gameTestEvent: {
        type: "game_test_observe",
        data: {
          sessionId: input.sessionId,
          playerId: input.playerId,
          observation,
        },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Error observing game: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

const TEST_ACTION_TIMEOUT_MS = 30_000;

export async function takeAction(input: TakeActionInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    const observation = await Promise.race([
      runner.takeAction(input.sessionId, input.playerId, input.action),
      new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(new Error("Action timed out after 30s — the game may have an infinite loop")),
          TEST_ACTION_TIMEOUT_MS,
        ),
      ),
    ]);
    return {
      success: true,
      message: `Action "${input.action.name}" executed`,
      data: { observation } satisfies TakeActionResultData,
      gameTestEvent: {
        type: "game_test_action",
        data: {
          sessionId: input.sessionId,
          playerId: input.playerId,
          action: input.action,
          observation,
        },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Error taking action: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function getHistory(input: GetHistoryInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    const history = await runner.getHistory(input.sessionId);
    return {
      success: true,
      message: `History retrieved (${history.currentTurn} turns)`,
      data: { history } satisfies GetHistoryResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error getting history: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function rewindToTurn(
  input: RewindToTurnInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    await runner.rewindToTurn(input.sessionId, input.turn);
    const players = await runner.getPlayers(input.sessionId);
    const viewerId = players[0]?.id ?? 1;
    const observation = await runner.observe(input.sessionId, viewerId);
    return {
      success: true,
      message: `Rewound to turn ${input.turn}`,
      data: { observation } satisfies RewindToTurnResultData,
      gameTestEvent: {
        type: "game_test_rewind",
        data: { sessionId: input.sessionId, turn: input.turn, observation },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Error rewinding: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function setGameState(
  input: SetGameStateInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    await runner.setState(input.sessionId, input.state);
    if (input.phase) {
      await runner.setPhaseStack(input.sessionId, [input.phase]);
    }
    const players = await runner.getPlayers(input.sessionId);
    const viewerId = players[0]?.id ?? 1;
    const observation = await runner.observe(input.sessionId, viewerId);
    return {
      success: true,
      message: "Game state updated",
      data: { observation } satisfies SetGameStateResultData,
      gameTestEvent: {
        type: "game_test_state_set",
        data: { sessionId: input.sessionId, observation },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Error setting state: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function queueRandom(input: QueueRandomInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    const queued: string[] = [];
    if (input.shuffleResult !== undefined) queued.push("shuffle");
    if (input.randomIntResult !== undefined) queued.push("randomInt");
    if (input.randomChoiceResult !== undefined) queued.push("randomChoice");
    if (input.coinFlipResult !== undefined) queued.push("coinFlip");

    await runner.queueRandom(input.sessionId, {
      shuffleResult: input.shuffleResult,
      randomIntResult: input.randomIntResult,
      randomChoiceResult: input.randomChoiceResult,
      coinFlipResult: input.coinFlipResult,
    });

    return {
      success: true,
      message: `Queued random results: ${queued.join(", ")}`,
      data: { queued } satisfies QueueRandomResultData,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error queueing random: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function setTestDate(input: SetTestDateInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const runner = getRunner(ctx);
    if (!(await runner.hasSession(input.sessionId))) {
      return {
        success: false,
        message: `Test session ${input.sessionId} expired (sessions are lost on service restart). Call startTestGame to create a new one.`,
      };
    }
    await runner.setTestDate(input.sessionId, input.date);
    return {
      success: true,
      message: `Test date set to ${input.date}. services.date.today() will now return "${input.date}".`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Error setting test date: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function startBuilding(
  input: StartBuildingInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  let spec: string | null = null;

  if (!ctx.skipSpecGeneration && ctx.generateSpec) {
    try {
      const specMessages = ctx.messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

      spec = await ctx.generateSpec({ messages: specMessages });
      ctx.onSpecGenerated(spec);
    } catch (err) {
      logger.warn("Spec generation failed during startBuilding", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    success: true,
    message: spec
      ? "Building started. A game specification has been generated — build the game according to it. Research the framework, then write and test the game."
      : "Building started. Research the framework, then write and test the game.",
    data: {
      acknowledgment: input.acknowledgment,
      ...(spec && { spec }),
    } satisfies StartBuildingResultData,
  };
}

export async function markBuilt(input: MarkBuiltInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Wait for any background asset generation to complete before validating
    let assetStatuses: Record<string, string> | undefined;
    if (ctx.pendingAssets) {
      const result = await ctx.pendingAssets.awaitAll();
      assetStatuses = result.statuses;
      if (result.failed.length > 0) {
        logger.warn("Some background assets failed during generation", { failed: result.failed });
      }
    }

    const gameFiles = await readGameFiles(ctx.sandbox);
    if (Object.keys(gameFiles).length === 0) {
      return { success: false, message: "No game files found. Write your game code first." };
    }

    const runner = getRunner(ctx);
    const [compilation, gameRunnerResult, lintResult] = await Promise.all([
      compile({}, ctx),
      runner.compile(gameFiles),
      lint({}, ctx),
    ]);

    const failures: string[] = [];
    let failureData: unknown;

    if (!compilation.success) {
      failures.push(`TypeScript type errors must be fixed: ${compilation.message}`);
      failureData = compilation.data;
    }
    if (!gameRunnerResult.success) {
      failures.push(`Game does not compile: ${gameRunnerResult.error}`);
    }
    if (!lintResult.success) {
      failures.push(`Lint errors must be fixed: ${lintResult.message}`);
      failureData ??= lintResult.data;
    }
    if (failures.length > 0) {
      return { success: false, message: failures.join("\n\n"), data: failureData };
    }

    if (ctx.gameId && ctx.getPersistedAssetSlugs) {
      const persistedSlugs = await ctx.getPersistedAssetSlugs(ctx.gameId);
      const missingSlugs = getMissingAssetSlugs(gameRunnerResult.manifest, persistedSlugs);

      if (missingSlugs.length > 0) {
        if (ctx.externalAssetGeneration) {
          logger.warn("markBuilt: missing assets with external generation, proceeding", {
            missingSlugs,
          });
          return {
            success: true,
            message: `Game is built. ${missingSlugs.length} asset(s) not yet generated.`,
            data: {
              userSummary: input.userSummary,
              versionLabel: input.versionLabel,
              ...(assetStatuses && { assetStatuses }),
            } satisfies MarkBuiltResultData,
          };
        }

        const persistedList = [...persistedSlugs];
        const looksLikeMismatch =
          persistedList.length > 0 &&
          missingSlugs.length > 0 &&
          !missingSlugs.some((s) => persistedSlugs.has(s));

        let message = `Some of the declared assets were not generated: ${missingSlugs.join(", ")}.`;
        if (looksLikeMismatch) {
          message += `\n\nPersisted assets in DB (${persistedList.length}): ${persistedList.join(", ")}.`;
          message +=
            "\n\nThis looks like a slug mismatch — the manifest declares different slugs than the generated assets. Import IMAGES from game/assets.ts and use it as manifest.assets.images to ensure slugs match.";
        }

        return {
          success: false,
          message,
          data: assetStatuses ? { assetStatuses } : undefined,
        };
      }
    }

    return {
      success: true,
      message: "Game is built and ready to play!",
      data: {
        userSummary: input.userSummary,
        versionLabel: input.versionLabel,
        ...(assetStatuses && { assetStatuses }),
      } satisfies MarkBuiltResultData,
    };
  } catch (error) {
    if (error instanceof FatalToolError) throw error;
    if (error instanceof StaleDependenciesError) throw error;
    return {
      success: false,
      message: `Error marking game built: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function refreshPreview(
  _input: RefreshPreviewInput,
  _ctx: ToolContext,
): Promise<ToolResult> {
  return {
    success: true,
    message: "Preview refresh requested.",
  };
}

export async function snapshot(_input: SnapshotInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    if (!ctx.requestSnapshot) {
      return { success: false, message: "Snapshot not available in this context." };
    }

    const snapshotData = await ctx.requestSnapshot();
    if (!snapshotData) {
      return {
        success: false,
        message:
          "No snapshot received. The user may not have the preview panel open, or the game may not be running.",
      };
    }

    const base64Data = snapshotData.screenshot.replace(/^data:image\/\w+;base64,/, "");

    return {
      success: true,
      message: "Snapshot captured.",
      data: {
        gameState: snapshotData.gameState,
        viewingPlayer: snapshotData.viewingPlayer,
      } satisfies SnapshotResultData,
      image: { base64: base64Data, mediaType: "image/png" },
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to capture snapshot: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
