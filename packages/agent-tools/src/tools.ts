import type { ChannelEvent } from "@fifth-door/schemas";
import { type Tool, tool } from "ai";
import * as handlers from "./handlers";
import { PendingAssetTracker } from "./pending-assets";
import * as schemas from "./schemas";
import type { AgentCallbacks, ToolContext } from "./types";
import { schemaDescription, withDebugMessage, wrapHandler } from "./wrap";

// ---------------------------------------------------------------------------
// Tool name constants
// ---------------------------------------------------------------------------

export const ALL_TOOL_NAMES = [
  "readFile",
  "writeFile",
  "editFile",
  "deleteFile",
  "bash",
  "grep",
  "listFiles",
  "compile",
  "lint",
  "search",
  "startTestGame",
  "observeGame",
  "takeAction",
  "getHistory",
  "rewindToTurn",
  "setGameState",
  "queueRandom",
  "setTestDate",
  "startBuilding",
  "markBuilt",
  "refreshPreview",
  "listGameContent",
  "getGameContent",
  "upsertGameContent",
  "deleteGameContent",
  "listPlayerContent",
  "getPlayerContent",
  "upsertPlayerContent",
  "deletePlayerContent",
  "brainstorm",
  "generateAsset",
  "generateAssetSet",
  "generateCoverArt",
  "updateStyleReference",
  "setupMatchWithParameters",
  "reportCapabilityGap",
  "askQuestions",
  "loadSkills",
  "submitPlan",
  "submitEdit",
  "respond",
] as const;

export type ToolName = (typeof ALL_TOOL_NAMES)[number];

const PLANNING_TOOL_NAMES: readonly ToolName[] = [
  "loadSkills",
  "submitPlan",
  "submitEdit",
  "respond",
];

/** Default production agent: everything except planning tools (PM-only). */
export const DEFAULT_TOOLS: readonly ToolName[] = ALL_TOOL_NAMES.filter(
  (n) => !PLANNING_TOOL_NAMES.includes(n),
);

/** Orchestrated PM: planning tools only. */
export const PM_TOOLS: readonly ToolName[] = [...PLANNING_TOOL_NAMES];

/** Orchestrated engineer: filesystem, build, content, session lifecycle, reporting. */
export const ENGINEER_TOOLS: readonly ToolName[] = [
  "readFile",
  "writeFile",
  "editFile",
  "deleteFile",
  "bash",
  "grep",
  "listFiles",
  "compile",
  "lint",
  "search",
  "startBuilding",
  "markBuilt",
  "refreshPreview",
  "listGameContent",
  "getGameContent",
  "upsertGameContent",
  "deleteGameContent",
  "listPlayerContent",
  "getPlayerContent",
  "upsertPlayerContent",
  "deletePlayerContent",
  "setupMatchWithParameters",
  "reportCapabilityGap",
];

/** Evals: default tools minus askQuestions. */
export const EVAL_TOOLS: readonly ToolName[] = DEFAULT_TOOLS.filter((n) => n !== "askQuestions");

// ---------------------------------------------------------------------------
// Tool registry
// ---------------------------------------------------------------------------

type OnEvent = (event: ChannelEvent) => Promise<void>;

type ToolBuilder = (ctx: ToolContext, callbacks: AgentCallbacks) => Tool;

const TOOL_BUILDERS: Record<ToolName, ToolBuilder> = {
  readFile: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.readFileSchema, "readFileSchema"),
      inputSchema: withDebugMessage(schemas.readFileSchema),
      execute: wrapHandler("readFile", handlers.readFile, ctx, callbacks),
    }),
  writeFile: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.writeFileSchema, "writeFileSchema"),
      inputSchema: withDebugMessage(schemas.writeFileSchema),
      execute: wrapHandler("writeFile", handlers.writeFile, ctx, callbacks),
    }),
  editFile: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.editFileSchema, "editFileSchema"),
      inputSchema: withDebugMessage(schemas.editFileSchema),
      execute: wrapHandler("editFile", handlers.editFile, ctx, callbacks),
    }),
  deleteFile: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.deleteFileSchema, "deleteFileSchema"),
      inputSchema: withDebugMessage(schemas.deleteFileSchema),
      execute: wrapHandler("deleteFile", handlers.deleteFile, ctx, callbacks),
    }),
  bash: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.bashSchema, "bashSchema"),
      inputSchema: schemas.bashSchema,
      execute: wrapHandler("bash", handlers.bash, ctx, callbacks),
    }),
  grep: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.grepSchema, "grepSchema"),
      inputSchema: schemas.grepSchema,
      execute: wrapHandler("grep", handlers.grep, ctx, callbacks),
    }),
  listFiles: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.listFilesSchema, "listFilesSchema"),
      inputSchema: withDebugMessage(schemas.listFilesSchema),
      execute: wrapHandler("listFiles", handlers.listFiles, ctx, callbacks),
    }),
  compile: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.compileSchema, "compileSchema"),
      inputSchema: withDebugMessage(schemas.compileSchema),
      execute: wrapHandler("compile", handlers.compile, ctx, callbacks),
    }),
  lint: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.lintSchema, "lintSchema"),
      inputSchema: withDebugMessage(schemas.lintSchema),
      execute: wrapHandler("lint", handlers.lint, ctx, callbacks),
    }),
  search: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.searchSchema, "searchSchema"),
      inputSchema: withDebugMessage(schemas.searchSchema),
      execute: wrapHandler("search", handlers.search, ctx, callbacks),
    }),
  startTestGame: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.startTestGameSchema, "startTestGameSchema"),
      inputSchema: withDebugMessage(schemas.startTestGameSchema),
      execute: wrapHandler("startTestGame", handlers.startTestGame, ctx, callbacks),
    }),
  observeGame: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.observeGameSchema, "observeGameSchema"),
      inputSchema: withDebugMessage(schemas.observeGameSchema),
      execute: wrapHandler("observeGame", handlers.observeGame, ctx, callbacks),
    }),
  takeAction: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.takeActionSchema, "takeActionSchema"),
      inputSchema: withDebugMessage(schemas.takeActionSchema),
      execute: wrapHandler("takeAction", handlers.takeAction, ctx, callbacks),
    }),
  getHistory: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.getHistorySchema, "getHistorySchema"),
      inputSchema: withDebugMessage(schemas.getHistorySchema),
      execute: wrapHandler("getHistory", handlers.getHistory, ctx, callbacks),
    }),
  rewindToTurn: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.rewindToTurnSchema, "rewindToTurnSchema"),
      inputSchema: withDebugMessage(schemas.rewindToTurnSchema),
      execute: wrapHandler("rewindToTurn", handlers.rewindToTurn, ctx, callbacks),
    }),
  setGameState: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.setGameStateSchema, "setGameStateSchema"),
      inputSchema: withDebugMessage(schemas.setGameStateSchema),
      execute: wrapHandler("setGameState", handlers.setGameState, ctx, callbacks),
    }),
  queueRandom: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.queueRandomSchema, "queueRandomSchema"),
      inputSchema: withDebugMessage(schemas.queueRandomSchema),
      execute: wrapHandler("queueRandom", handlers.queueRandom, ctx, callbacks),
    }),
  setTestDate: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.setTestDateSchema, "setTestDateSchema"),
      inputSchema: withDebugMessage(schemas.setTestDateSchema),
      execute: wrapHandler("setTestDate", handlers.setTestDate, ctx, callbacks),
    }),
  startBuilding: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.startBuildingSchema, "startBuildingSchema"),
      inputSchema: withDebugMessage(schemas.startBuildingSchema),
      execute: wrapHandler("startBuilding", handlers.startBuilding, ctx, callbacks),
    }),
  markBuilt: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.markBuiltSchema, "markBuiltSchema"),
      inputSchema: withDebugMessage(schemas.markBuiltSchema),
      execute: wrapHandler("markBuilt", handlers.markBuilt, ctx, callbacks),
    }),
  refreshPreview: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.refreshPreviewSchema, "refreshPreviewSchema"),
      inputSchema: withDebugMessage(schemas.refreshPreviewSchema),
      execute: wrapHandler("refreshPreview", handlers.refreshPreview, ctx, callbacks),
    }),
  listGameContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.listGameContentSchema, "listGameContentSchema"),
      inputSchema: withDebugMessage(schemas.listGameContentSchema),
      execute: wrapHandler("listGameContent", handlers.listGameContent, ctx, callbacks),
    }),
  getGameContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.getGameContentSchema, "getGameContentSchema"),
      inputSchema: withDebugMessage(schemas.getGameContentSchema),
      execute: wrapHandler("getGameContent", handlers.getGameContent, ctx, callbacks),
    }),
  upsertGameContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.upsertGameContentSchema, "upsertGameContentSchema"),
      inputSchema: withDebugMessage(schemas.upsertGameContentSchema),
      execute: wrapHandler("upsertGameContent", handlers.upsertGameContent, ctx, callbacks),
    }),
  deleteGameContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.deleteGameContentSchema, "deleteGameContentSchema"),
      inputSchema: withDebugMessage(schemas.deleteGameContentSchema),
      execute: wrapHandler("deleteGameContent", handlers.deleteGameContent, ctx, callbacks),
    }),
  listPlayerContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.listPlayerContentSchema, "listPlayerContentSchema"),
      inputSchema: withDebugMessage(schemas.listPlayerContentSchema),
      execute: wrapHandler("listPlayerContent", handlers.listPlayerContent, ctx, callbacks),
    }),
  getPlayerContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.getPlayerContentSchema, "getPlayerContentSchema"),
      inputSchema: withDebugMessage(schemas.getPlayerContentSchema),
      execute: wrapHandler("getPlayerContent", handlers.getPlayerContent, ctx, callbacks),
    }),
  upsertPlayerContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(
        schemas.upsertPlayerContentSchema,
        "upsertPlayerContentSchema",
      ),
      inputSchema: withDebugMessage(schemas.upsertPlayerContentSchema),
      execute: wrapHandler("upsertPlayerContent", handlers.upsertPlayerContent, ctx, callbacks),
    }),
  deletePlayerContent: (ctx, callbacks) =>
    tool({
      description: schemaDescription(
        schemas.deletePlayerContentSchema,
        "deletePlayerContentSchema",
      ),
      inputSchema: withDebugMessage(schemas.deletePlayerContentSchema),
      execute: wrapHandler("deletePlayerContent", handlers.deletePlayerContent, ctx, callbacks),
    }),
  brainstorm: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.brainstormSchema, "brainstormSchema"),
      inputSchema: withDebugMessage(schemas.brainstormSchema),
      execute: wrapHandler(
        "brainstorm",
        (input, _ctx) => handlers.brainstorm(input),
        ctx,
        callbacks,
      ),
    }),
  generateAsset: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.generateAssetSchema, "generateAssetSchema"),
      inputSchema: withDebugMessage(schemas.generateAssetSchema),
      execute: wrapHandler("generateAsset", handlers.generateAsset, ctx, callbacks),
    }),
  generateAssetSet: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.generateAssetSetSchema, "generateAssetSetSchema"),
      inputSchema: withDebugMessage(schemas.generateAssetSetSchema),
      execute: wrapHandler("generateAssetSet", handlers.generateAssetSet, ctx, callbacks),
    }),
  generateCoverArt: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.generateCoverArtSchema, "generateCoverArtSchema"),
      inputSchema: withDebugMessage(schemas.generateCoverArtSchema),
      execute: wrapHandler(
        "generateCoverArt",
        (input, _ctx) => handlers.generateCoverArt(input),
        ctx,
        callbacks,
      ),
    }),
  updateStyleReference: (ctx, callbacks) =>
    tool({
      description: schemaDescription(
        schemas.updateStyleReferenceSchema,
        "updateStyleReferenceSchema",
      ),
      inputSchema: withDebugMessage(schemas.updateStyleReferenceSchema),
      execute: wrapHandler(
        "updateStyleReference",
        (input, _ctx) => handlers.updateStyleReference(input),
        ctx,
        callbacks,
      ),
    }),
  setupMatchWithParameters: (ctx, callbacks) =>
    tool({
      description: schemaDescription(
        schemas.setupMatchWithParametersSchema,
        "setupMatchWithParametersSchema",
      ),
      inputSchema: withDebugMessage(schemas.setupMatchWithParametersSchema),
      execute: wrapHandler(
        "setupMatchWithParameters",
        (input, _ctx) => handlers.setupMatchWithParameters(input),
        ctx,
        callbacks,
      ),
    }),
  reportCapabilityGap: (ctx, callbacks) =>
    tool({
      description: schemaDescription(
        schemas.reportCapabilityGapSchema,
        "reportCapabilityGapSchema",
      ),
      inputSchema: withDebugMessage(schemas.reportCapabilityGapSchema),
      execute: wrapHandler("reportCapabilityGap", handlers.reportCapabilityGap, ctx, callbacks),
    }),
  askQuestions: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.askQuestionsSchema, "askQuestionsSchema"),
      inputSchema: withDebugMessage(schemas.askQuestionsSchema),
      execute: wrapHandler(
        "askQuestions",
        (input, _ctx) => handlers.askQuestions(input),
        ctx,
        callbacks,
      ),
    }),
  loadSkills: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.loadSkillsSchema, "loadSkillsSchema"),
      inputSchema: withDebugMessage(schemas.loadSkillsSchema),
      execute: wrapHandler("loadSkills", handlers.loadSkills, ctx, callbacks),
    }),
  submitPlan: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.submitPlanSchema, "submitPlanSchema"),
      inputSchema: withDebugMessage(schemas.submitPlanSchema),
      execute: wrapHandler(
        "submitPlan",
        (input, _ctx) => handlers.submitPlan(input),
        ctx,
        callbacks,
      ),
    }),
  submitEdit: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.submitEditSchema, "submitEditSchema"),
      inputSchema: withDebugMessage(schemas.submitEditSchema),
      execute: wrapHandler(
        "submitEdit",
        (input, _ctx) => handlers.submitEdit(input),
        ctx,
        callbacks,
      ),
    }),
  respond: (ctx, callbacks) =>
    tool({
      description: schemaDescription(schemas.respondSchema, "respondSchema"),
      inputSchema: withDebugMessage(schemas.respondSchema),
      execute: wrapHandler("respond", (input, _ctx) => handlers.respond(input), ctx, callbacks),
    }),
};

// ---------------------------------------------------------------------------
// Tool set builders
// ---------------------------------------------------------------------------

/**
 * Build a tool set from an explicit list of tool names.
 */
export function buildToolSet(
  ctx: ToolContext,
  callbacks: AgentCallbacks,
  onEvent: OnEvent,
  names: readonly ToolName[],
) {
  ctx.pendingAssets = new PendingAssetTracker(onEvent);

  const tools: Record<string, ReturnType<ToolBuilder>> = {};
  for (const name of names) {
    tools[name] = TOOL_BUILDERS[name](ctx, callbacks);
  }
  return tools;
}

/**
 * Build the default tool set for the production AiAgent (excludes PM-only planning tools).
 */
export function buildDefaultTools(ctx: ToolContext, callbacks: AgentCallbacks, onEvent: OnEvent) {
  return buildToolSet(ctx, callbacks, onEvent, DEFAULT_TOOLS);
}
