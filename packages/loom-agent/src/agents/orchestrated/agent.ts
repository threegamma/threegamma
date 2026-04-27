import * as handlers from "@fifth-door/agent-tools";
import {
  type AgentCallbacks,
  ENGINEER_TOOLS,
  type ToolContext,
  wrapHandler,
} from "@fifth-door/agent-tools";
import type { ChatMessage } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { LoomAgentEffort, LoomAgentModelKey } from "@fifth-door/loom";
import type { AgentContext, LoomAgent } from "../../agent";
import type { AgentResult } from "../../types";
import { AiAgent } from "../default/ai";
import { applyAssetPatch, readAssetsFile, writeAssetsFile } from "./assets";
import { buildEngineerPrompt } from "./engineer-prompt";
import type { AssetDeclaration, CoverArtParams, PMPlan } from "./pm";
import { runPM } from "./pm";

export interface OrchestratedAgentConfig {
  modelKey?: LoomAgentModelKey;
  effort?: LoomAgentEffort;
  disableThinking?: boolean;
  persistPlan?: (plan: string) => Promise<void>;
  persistPmHistory?: (history: unknown[]) => Promise<void>;
}

export class OrchestratedAgent implements LoomAgent {
  readonly name = "orchestrated";

  constructor(private config: OrchestratedAgentConfig = {}) {}

  async run(context: AgentContext): Promise<AgentResult> {
    const { session, toolContext, callbacks } = context;

    // If the engineer already started building (e.g. Inngest replay after a completed turn),
    // skip PM and resume the engineer directly. Prior engineer turns are memoized by Inngest,
    // so the engineer can continue from where it left off.
    if (this.isBuildInProgress(session)) {
      logger.info("Orchestrated agent: build in progress, resuming engineer");
      return this.runEngineer(context, buildEngineerPrompt("build", []));
    }

    const lastUserMessage = [...session.messages]
      .reverse()
      .find(
        (m) => m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0,
      );

    if (!lastUserMessage) {
      throw new Error("No user messages found for PM agent");
    }

    const existingAssets = session.spec ? await readAssetsFile(toolContext) : [];

    logger.info("Orchestrated agent: running PM", {
      hasHistory: !!session.pmHistory,
      historyLength: session.pmHistory?.length ?? 0,
      hasExistingSpec: !!session.spec,
      existingAssetCount: existingAssets.length,
    });

    const pmResult = await runPM({
      userMessage: lastUserMessage.content,
      existingSpec: session.spec ?? undefined,
      existingAssets: existingAssets.length > 0 ? existingAssets : undefined,
      pmHistory: session.pmHistory as ChatMessage[] | undefined,
    });

    session.pmHistory = pmResult.pmHistory;
    if (this.config.persistPmHistory) {
      this.config.persistPmHistory(pmResult.pmHistory).catch((err) => {
        logger.warn("Failed to persist PM history", {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }

    switch (pmResult.type) {
      case "respond": {
        const { message, questions } = pmResult.output;

        await callbacks.onEvent({
          type: "text",
          data: { content: message },
          timestamp: new Date().toISOString(),
        });

        if (questions && questions.length > 0) {
          await callbacks.onEvent({
            type: "questions",
            data: { questions },
            timestamp: new Date().toISOString(),
          });
        }

        return {
          text: message,
          steps: [],
          usage: {},
        };
      }

      case "plan": {
        const planDocument = formatPlanDocument(pmResult.output);
        session.spec = planDocument;

        logger.info("Orchestrated agent: plan produced", {
          specLength: pmResult.output.spec.length,
          designDecisions: pmResult.output.designDecisions.length,
          tasks: pmResult.output.tasks.length,
          imageAssetCount: pmResult.output.assets.images.length,
        });

        if (this.config.persistPlan) {
          this.config.persistPlan(planDocument).catch((err) => {
            logger.warn("Failed to persist PM plan", {
              error: err instanceof Error ? err.message : String(err),
            });
          });
        }

        const { assets } = pmResult.output;

        await writeAssetsFile(toolContext, assets.images, assets.soundSets);

        if (assets.images.length > 0) {
          this.generateImages(assets.images, toolContext, callbacks).catch((err) => {
            logger.warn("Asset generation from PM plan failed", {
              error: err instanceof Error ? err.message : String(err),
            });
          });
        }

        if (pmResult.output.coverArt) {
          this.generateCoverArt(pmResult.output.coverArt, callbacks).catch((err) => {
            logger.warn("Cover art generation from PM plan failed", {
              error: err instanceof Error ? err.message : String(err),
            });
          });
        }

        return this.runEngineer(context, buildEngineerPrompt("build", pmResult.output.tasks));
      }

      case "edit": {
        if (pmResult.output.spec) {
          session.spec = pmResult.output.spec;

          if (this.config.persistPlan) {
            this.config.persistPlan(pmResult.output.spec).catch((err) => {
              logger.warn("Failed to persist updated spec", {
                error: err instanceof Error ? err.message : String(err),
              });
            });
          }
        }

        if (pmResult.output.assets) {
          const existing = await readAssetsFile(toolContext);
          const { images: patched, toGenerate } = applyAssetPatch(existing, pmResult.output.assets);

          await writeAssetsFile(toolContext, patched, []);

          if (toGenerate.length > 0) {
            const generatePromise = this.generateImages(toGenerate, toolContext, callbacks);
            if (pmResult.output.tasks.length > 0) {
              generatePromise.catch((err) => {
                logger.warn("Asset generation from PM edit failed", {
                  error: err instanceof Error ? err.message : String(err),
                });
              });
            } else {
              await generatePromise;
            }
          }
        }

        if (pmResult.output.coverArt) {
          const coverArtPromise = this.generateCoverArt(pmResult.output.coverArt, callbacks);
          if (pmResult.output.tasks.length > 0) {
            coverArtPromise.catch((err) => {
              logger.warn("Cover art generation from PM edit failed", {
                error: err instanceof Error ? err.message : String(err),
              });
            });
          } else {
            await coverArtPromise;
          }
        }

        logger.info("Orchestrated agent: edit produced", {
          taskCount: pmResult.output.tasks.length,
          hasSpecUpdate: !!pmResult.output.spec,
          hasAssetUpdate: !!pmResult.output.assets,
          hasCoverArt: !!pmResult.output.coverArt,
        });

        if (pmResult.output.tasks.length === 0) {
          return { text: "Asset update complete.", steps: [], usage: {} };
        }

        return this.runEngineer(context, buildEngineerPrompt("edit", pmResult.output.tasks));
      }
    }
  }

  private isBuildInProgress(session: AgentContext["session"]): boolean {
    let lastUserIdx = -1;
    for (let i = session.messages.length - 1; i >= 0; i--) {
      if (session.messages[i].role === "user") {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return false;
    return session.messages
      .slice(lastUserIdx + 1)
      .some((m) => m.toolCalls?.some((tc) => tc.name === "startBuilding"));
  }

  private runEngineer(context: AgentContext, systemPrompt: string): Promise<AgentResult> {
    logger.info("Orchestrated agent: starting engineer");
    context.toolContext.skipSpecGeneration = true;
    context.toolContext.externalAssetGeneration = true;
    const engineer = new AiAgent({
      modelKey: this.config.modelKey,
      effort: this.config.effort,
      disableThinking: this.config.disableThinking,
      tools: ENGINEER_TOOLS,
      systemPrompt,
      reapplyCompaction: true,
    });
    return engineer.run(context);
  }

  private async generateCoverArt(params: CoverArtParams, callbacks: AgentCallbacks): Promise<void> {
    logger.info("Orchestrated agent: generating cover art", { gameTitle: params.gameTitle });
    const result = await handlers.generateCoverArt(params);
    if (result.coverArtEvent) {
      await callbacks.onEvent(result.coverArtEvent);
    }
  }

  private async generateImages(
    images: AssetDeclaration[],
    toolContext: ToolContext,
    callbacks: AgentCallbacks,
  ): Promise<void> {
    if (images.length === 0) return;

    logger.info("Orchestrated agent: generating images", { count: images.length });

    const wrappedGenerateAssetSet = wrapHandler(
      "generateAssetSet",
      handlers.generateAssetSet,
      toolContext,
      callbacks,
    );

    await wrappedGenerateAssetSet({
      sharedDescription: "Game assets in a consistent visual style",
      items: images.map((img) => ({ slug: img.slug, description: img.description })),
      orientation: "square" as const,
      transparent: true,
    });
  }
}

function formatPlanDocument(pmOutput: PMPlan): string {
  const sections: string[] = [];

  sections.push(pmOutput.spec);

  if (pmOutput.designDecisions.length > 0) {
    sections.push("# Design Decisions\n");
    for (const dd of pmOutput.designDecisions) {
      sections.push(`- **[${dd.category}]** ${dd.decision}`);
    }
    sections.push("");
  }

  return sections.join("\n");
}
