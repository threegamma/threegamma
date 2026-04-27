export interface ToolOutput {
  success?: boolean;
  message?: string;
}

export interface ConversationMetadata {
  lastError?: {
    message: string;
    recoverable: boolean;
    timestamp: string;
  };
}

export interface SessionMetrics {
  publicId: string;
  gameId: number | null;
  gameTitle: string | null;
  userPrompt: string | null;
  compileAttempts: number;
  compileFailures: number;
  lintAttempts: number;
  lintFailures: number;
  markBuiltAttempts: number;
  markBuiltFailures: number;
  markBuiltSucceeded: boolean;
  searchCalls: number;
  timeToCompletionMinutes: number | null;
  compileFixLoopMinutes: number | null;
  compileErrors: string[];
  lintErrors: string[];
  hasConversationError: boolean;
  conversationErrorMessage: string | null;
}

export interface AggregateMetrics {
  totalSessions: number;
  sessionsCompleted: number;
  sessionsWithCompileFailures: number;
  sessionsWithLintFailures: number;
  sessionsWithMarkBuiltFailures: number;
  sessionsWithConversationErrors: number;
  avgTimeToCompletionMinutes: number | null;
  topCompileErrors: Array<{ error: string; count: number }>;
  topLintErrors: Array<{ error: string; count: number }>;
  sessions: SessionMetrics[];
}
