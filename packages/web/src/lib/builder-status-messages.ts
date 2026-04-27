/**
 * Status messages for Builder agent jobs
 * Maps Builder job types to their corresponding status messages for display in the UI
 */

export type BuilderJobStatus = "completed" | "running" | "pending" | "failed";

export interface BuilderJobStatusMessages {
  completed: string;
  running: string;
  pending: string;
  failed: string;
}

export const BUILDER_JOB_STATUS_MESSAGES: Record<string, BuilderJobStatusMessages> = {
  "builder-modification-plan": {
    completed: "Plan ready for review! Check your pending plans.",
    running: "Analyzing code and creating plan...",
    pending: "Analyzing code and creating plan...",
    failed: "Failed to create plan. Please try again.",
  },
  "builder-modification-act": {
    completed: "Implementation complete! Your game has been updated.",
    running: "Implementing changes to your game...",
    pending: "Implementing changes to your game...",
    failed: "Implementation failed. Please try again.",
  },
} as const;

/**
 * Fallback messages when Builder job type is not found in configuration
 */
export const BUILDER_FALLBACK_STATUS_MESSAGES: Record<BuilderJobStatus, string> = {
  completed: "Complete! Your game has been updated.",
  running: "Processing your request...",
  pending: "Processing your request...",
  failed: "Operation failed. Please try again.",
} as const;

/**
 * Gets the appropriate status text for a Builder job
 * @param jobType - The type of Builder job
 * @param status - The current status of the job
 * @param currentStep - Optional current step text (takes precedence)
 * @returns The status message to display
 */
export function getBuilderJobStatusText(
  jobType?: string,
  status?: string,
  currentStep?: string,
): string {
  // Use current step if available
  if (currentStep) {
    return currentStep;
  }

  // Get message from configuration
  const jobMessages = jobType ? BUILDER_JOB_STATUS_MESSAGES[jobType] : undefined;
  if (jobMessages && status) {
    return jobMessages[status as BuilderJobStatus] ?? jobMessages.running;
  }

  // Fallback messages
  if (status && status in BUILDER_FALLBACK_STATUS_MESSAGES) {
    return BUILDER_FALLBACK_STATUS_MESSAGES[status as BuilderJobStatus];
  }

  return BUILDER_FALLBACK_STATUS_MESSAGES.running;
}
