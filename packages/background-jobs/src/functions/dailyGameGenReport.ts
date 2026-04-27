import type { GameGenReportRepository, ToolMessageRow } from "@fifth-door/db/repositories";
import { createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { slack } from "@fifth-door/utils";
import { inngest } from "../client";
import type {
  AggregateMetrics,
  ConversationMetadata,
  SessionMetrics,
  ToolOutput,
} from "./dailyGameGenReport.types";

const EMPTY_METRICS: AggregateMetrics = {
  totalSessions: 0,
  sessionsCompleted: 0,
  sessionsWithCompileFailures: 0,
  sessionsWithLintFailures: 0,
  sessionsWithMarkBuiltFailures: 0,
  sessionsWithConversationErrors: 0,
  avgTimeToCompletionMinutes: null,
  topCompileErrors: [],
  topLintErrors: [],
  sessions: [],
};

export async function collectMetrics(repo: GameGenReportRepository): Promise<AggregateMetrics> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const sessions = await repo.findSessionsSince("builder", since);

  if (sessions.length === 0) return EMPTY_METRICS;

  const sessionIds = sessions.map((s) => s.id);

  const [toolMessages, firstUserMessages] = await Promise.all([
    repo.findToolMessages(sessionIds),
    repo.findFirstUserMessages(sessionIds),
  ]);

  const toolsBySession = groupBy(toolMessages, (m) => m.sessionId);

  const firstUserBySession = new Map<number, { at: Date; content: string }>();
  for (const row of firstUserMessages) {
    firstUserBySession.set(row.sessionId, {
      at: new Date(row.firstMessageAt),
      content: row.content,
    });
  }

  const allCompileErrors: string[] = [];
  const allLintErrors: string[] = [];

  const sessionMetrics: SessionMetrics[] = sessions.map((session) => {
    const tools = toolsBySession.get(session.id) ?? [];
    const meta = session.metadata as ConversationMetadata | null;
    const firstUser = firstUserBySession.get(session.id);

    const counts = computeToolCounts(tools, allCompileErrors, allLintErrors);

    let timeToCompletionMinutes: number | null = null;
    if (counts.markBuiltSuccessTime && firstUser) {
      const elapsedMs = new Date(counts.markBuiltSuccessTime).getTime() - firstUser.at.getTime();
      timeToCompletionMinutes = elapsedMs / 60_000;
    }

    let compileFixLoopMinutes: number | null = null;
    if (counts.firstCompileFailureTime && counts.lastCompileSuccessTime) {
      const loopMs =
        new Date(counts.lastCompileSuccessTime).getTime() -
        new Date(counts.firstCompileFailureTime).getTime();
      compileFixLoopMinutes = loopMs / 60_000;
    }

    return {
      publicId: session.publicId,
      gameId: session.gameId,
      gameTitle: session.gameTitle,
      userPrompt: firstUser?.content ?? null,
      compileAttempts: counts.compileAttempts,
      compileFailures: counts.compileFailures,
      lintAttempts: counts.lintAttempts,
      lintFailures: counts.lintFailures,
      markBuiltAttempts: counts.markBuiltAttempts,
      markBuiltFailures: counts.markBuiltFailures,
      markBuiltSucceeded: counts.markBuiltSucceeded,
      searchCalls: counts.searchCalls,
      timeToCompletionMinutes,
      compileFixLoopMinutes,
      compileErrors: counts.compileErrors,
      lintErrors: counts.lintErrors,
      hasConversationError: !!meta?.lastError,
      conversationErrorMessage: meta?.lastError?.message ?? null,
    };
  });

  // Single pass for aggregate failure counts
  let sessionsWithCompileFailures = 0;
  let sessionsWithLintFailures = 0;
  let sessionsWithMarkBuiltFailures = 0;
  let sessionsWithConversationErrors = 0;
  let sessionsCompleted = 0;
  const completionTimes: number[] = [];

  for (const s of sessionMetrics) {
    if (s.compileFailures > 0) sessionsWithCompileFailures++;
    if (s.lintFailures > 0) sessionsWithLintFailures++;
    if (s.markBuiltFailures > 0) sessionsWithMarkBuiltFailures++;
    if (s.hasConversationError) sessionsWithConversationErrors++;
    if (s.markBuiltSucceeded) {
      sessionsCompleted++;
      if (s.timeToCompletionMinutes !== null) completionTimes.push(s.timeToCompletionMinutes);
    }
  }

  return {
    totalSessions: sessionMetrics.length,
    sessionsCompleted,
    sessionsWithCompileFailures,
    sessionsWithLintFailures,
    sessionsWithMarkBuiltFailures,
    sessionsWithConversationErrors,
    avgTimeToCompletionMinutes: computeAverage(completionTimes),
    topCompileErrors: topErrors(allCompileErrors),
    topLintErrors: topErrors(allLintErrors),
    sessions: sessionMetrics,
  };
}

export const dailyGameGenReport = inngest.createFunction(
  {
    id: "daily-game-gen-report",
    name: "Daily Game Generation Report",
    retries: 2,
    timeouts: {
      start: "30s",
      finish: "120s",
    },
  },
  process.env.NODE_ENV === "production"
    ? { cron: "TZ=America/New_York 0 11 * * *" } // 11am Eastern Time (handles DST automatically)
    : { event: "report.daily-game-gen" },
  async ({ container, step }) => {
    const repo = container.cradle.gameGenReportRepository;

    const metrics = await step.run("collect-metrics", async () => {
      return collectMetrics(repo);
    });

    if (metrics.totalSessions === 0) {
      await step.run("send-all-clear", async () => {
        await slack.notifyGameGenReport({
          report: "No builder sessions in the last 24 hours.",
          totalSessions: 0,
          sessionsCompleted: 0,
          sessionsWithCompileFailures: 0,
          sessionsWithLintFailures: 0,
          sessionsWithMarkBuiltFailures: 0,
        });
      });
      logger.info("Daily game gen report: no sessions found");
      return { success: true, totalSessions: 0 };
    }

    const previousReport = await step.run("fetch-previous-report", async () => {
      return repo.findLatestReport();
    });

    const report = await step.run("generate-report", async () => {
      return generateReport(metrics, previousReport?.report ?? null);
    });

    await step.run("save-report", async () => {
      await repo.saveReport(report, JSON.parse(JSON.stringify(metrics)));
    });

    await step.run("post-to-slack", async () => {
      await slack.notifyGameGenReport({
        report,
        totalSessions: metrics.totalSessions,
        sessionsCompleted: metrics.sessionsCompleted,
        sessionsWithCompileFailures: metrics.sessionsWithCompileFailures,
        sessionsWithLintFailures: metrics.sessionsWithLintFailures,
        sessionsWithMarkBuiltFailures: metrics.sessionsWithMarkBuiltFailures,
      });
    });

    logger.info("Daily game gen report sent", {
      totalSessions: metrics.totalSessions,
      sessionsCompleted: metrics.sessionsCompleted,
    });

    return { success: true, totalSessions: metrics.totalSessions };
  },
);

// --- Helpers ---

interface ToolCounts {
  compileAttempts: number;
  compileFailures: number;
  lintAttempts: number;
  lintFailures: number;
  markBuiltAttempts: number;
  markBuiltFailures: number;
  markBuiltSucceeded: boolean;
  markBuiltSuccessTime: Date | null;
  firstCompileFailureTime: Date | null;
  lastCompileSuccessTime: Date | null;
  searchCalls: number;
  compileErrors: string[];
  lintErrors: string[];
}

function computeToolCounts(
  tools: ToolMessageRow[],
  allCompileErrors: string[],
  allLintErrors: string[],
): ToolCounts {
  const counts: ToolCounts = {
    compileAttempts: 0,
    compileFailures: 0,
    lintAttempts: 0,
    lintFailures: 0,
    markBuiltAttempts: 0,
    markBuiltFailures: 0,
    markBuiltSucceeded: false,
    markBuiltSuccessTime: null,
    firstCompileFailureTime: null,
    lastCompileSuccessTime: null,
    searchCalls: 0,
    compileErrors: [],
    lintErrors: [],
  };

  for (const tool of tools) {
    const output = parseToolOutput(tool.toolOutput);

    switch (tool.toolName) {
      case "compile":
        counts.compileAttempts++;
        if (output.success === false) {
          counts.compileFailures++;
          if (!counts.firstCompileFailureTime) counts.firstCompileFailureTime = tool.createdAt;
          const err = truncateError(output.message);
          counts.compileErrors.push(err);
          allCompileErrors.push(err);
        } else if (output.success === true) {
          counts.lastCompileSuccessTime = tool.createdAt;
        }
        break;
      case "lint":
        counts.lintAttempts++;
        if (output.success === false) {
          counts.lintFailures++;
          const err = truncateError(output.message);
          counts.lintErrors.push(err);
          allLintErrors.push(err);
        }
        break;
      case "markBuilt":
        counts.markBuiltAttempts++;
        if (output.success === false) {
          counts.markBuiltFailures++;
        } else if (output.success === true && !counts.markBuiltSucceeded) {
          counts.markBuiltSucceeded = true;
          counts.markBuiltSuccessTime = tool.createdAt;
        }
        break;
      case "search":
        counts.searchCalls++;
        break;
    }
  }

  return counts;
}

function parseToolOutput(raw: unknown): ToolOutput {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as unknown as ToolOutput;
  }
  return {};
}

function truncateError(msg: string | undefined, maxLen = 100): string {
  if (!msg) return "unknown";
  return msg.length > maxLen ? `${msg.slice(0, maxLen)}...` : msg;
}

function topErrors(errors: string[], limit = 5): Array<{ error: string; count: number }> {
  const counts = new Map<string, number>();
  for (const err of errors) {
    counts.set(err, (counts.get(err) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([error, count]) => ({ error, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function computeAverage(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

function groupBy<T>(items: T[], keyFn: (item: T) => number): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

async function generateReport(
  metrics: AggregateMetrics,
  previousReport: string | null,
): Promise<string> {
  const baselineSection = previousReport
    ? `\n\nHere is the previous day's report for baseline comparison. Identify whether the same failure patterns are recurring, improving, or if new patterns have emerged:\n\n${previousReport}`
    : "\n\nThis is the first report — there is no baseline to compare against. Note this in the report.";

  const response = await createCompletion({
    model: MODELS.CLAUDE_4_6_SONNET,
    maxTokens: 2000,
    messages: [
      {
        role: "system",
        content:
          "You are an engineering analytics assistant for Fifth Door, an AI game creation platform. You analyze daily game generation metrics and write concise Slack reports. Use Slack mrkdwn formatting (*bold*, _italic_, `code`). Be direct and actionable. Focus on patterns engineers should investigate.",
      },
      {
        role: "user",
        content: `Here are the game generation metrics from the last 24 hours. Write a concise daily report.

${JSON.stringify(metrics, null, 2)}
${baselineSection}

Include:
1. A one-line summary (e.g. "X of Y sessions completed successfully")
2. For each session, rate game complexity 1-10 based on the user prompt and mechanics implied by the title
3. Compile failure analysis: rate, common error types, systemic issues
4. Lint failure analysis: recurring patterns
5. markBuilt failure analysis: root causes
6. Time analysis: average completion time, compile-fix loop time vs total time, any sessions stuck in long loops
7. Baseline comparison: are the same failure patterns recurring from the previous report, or have any improved? Any new patterns?
8. Actionable recommendations if patterns are concerning

Keep it under 2000 characters for Slack readability. If everything looks healthy, say so briefly.`,
      },
    ],
  });

  return response.message.content;
}
