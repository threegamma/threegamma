import type { ToolContext } from "@fifth-door/agent-tools";
import { assertPrebuiltDependenciesInstalled } from "../sandbox/dependencies";
import { generateSpec } from "../spec-generation";
import type { AgentSession } from "../types";

/** Build a ToolContext from an AgentSession */
export function buildToolContext(
  session: AgentSession,
  onSpecGenerated: (spec: string) => void,
  abortTurn?: AbortController,
): ToolContext {
  return {
    sandbox: session.sandbox,
    gameId: session.gameId,
    gameSlug: session.gameSlug,
    conversationId: session.conversationId,
    messages: session.messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    gameRunner: session.gameRunner,
    loomSearchService: session.loomSearchService,
    searchExcludePatterns: session.searchExcludePatterns,
    loomGameContentRepository: session.loomGameContentRepository,
    requestSnapshot: session.requestSnapshot,
    reportCapabilityGap: session.reportCapabilityGap,
    getStyleReference: session.getStyleReference,
    getPersistedAssetSlugs: session.getPersistedAssetSlugs,
    getAssetBase64: session.getAssetBase64,
    abortTurn,
    onSpecGenerated,
    assertDependencies: (commandName) =>
      assertPrebuiltDependenciesInstalled(session.sandbox, commandName),
    generateSpec,
  };
}
