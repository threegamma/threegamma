import { GENERATION_LOG_SCHEMA, JOB_SCHEMA } from "@fifth-door/schemas";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { cancelInngestJob } from "../utils/inngest";

const CANCEL_GENERATION_INPUT_SCHEMA = z.object({
  gameId: z.number(),
});

const CANCEL_GENERATION_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

const JOB_STATUS_INPUT_SCHEMA = z.object({
  jobId: z.number(),
});

const GAME_JOB_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  types: z.array(z.string()).optional(),
});

const ACTIVE_REMIX_JOB_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number(),
  type: z.string(),
  status: z.string(),
  currentStep: z.string().nullable(),
  progress: z.number().nullable(),
  createdAt: z.date(),
  gameTitle: z.string(),
});

const GET_ACTIVE_REMIX_JOBS_RESPONSE_SCHEMA = z.object({
  jobs: z.array(ACTIVE_REMIX_JOB_SCHEMA),
});

interface GenerationEvent {
  type: string;
  data: Record<string, unknown>;
  gameId: number;
  timestamp: string;
}

export const router = baseRouter.router({
  gameGeneration: baseRouter.router({
    cancelGeneration: protectedRouter
      .input(CANCEL_GENERATION_INPUT_SCHEMA)
      .output(CANCEL_GENERATION_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);

        if (!game) {
          throw new Error(`Game with ID ${input.gameId} does not exist`);
        }

        const existingJob = await context.cradle.jobRepository.findByGameId(input.gameId);

        if (existingJob && (existingJob.status === "running" || existingJob.status === "queued")) {
          if (existingJob.externalId) {
            await cancelInngestJob(existingJob.externalId);
          }
          await context.cradle.jobRepository.updateStatus(existingJob.id, "cancelled");
        }

        await context.cradle.gameRepository.transitionBuildToCanceled(input.gameId);

        return {
          success: true,
          message: "Generation canceled successfully",
        };
      }),

    getStatus: protectedRouter
      .input(JOB_STATUS_INPUT_SCHEMA)
      .output(JOB_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const job = await context.cradle.jobRepository.findById(input.jobId);
        return job || null;
      }),

    getJobByGameId: protectedRouter
      .input(GAME_JOB_INPUT_SCHEMA)
      .output(JOB_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const job = await context.cradle.jobRepository.findByGameId(input.gameId, input.types);
        return job || null;
      }),

    getActiveRemixJobs: baseRouter
      .output(GET_ACTIVE_REMIX_JOBS_RESPONSE_SCHEMA)
      .handler(async ({ context }) => {
        if (!context.user) {
          return { jobs: [] };
        }
        const jobs = await context.cradle.jobRepository.findActiveRemixJobsForUser(context.user.id);
        const validJobs = jobs
          .filter((job): job is typeof job & { gameId: number } => job.gameId !== null)
          .map((job) => ({
            id: job.id,
            gameId: job.gameId,
            type: job.type,
            status: job.status,
            currentStep: job.currentStep,
            progress: job.progress,
            createdAt: job.createdAt,
            gameTitle: job.gameTitle,
          }));
        return { jobs: validJobs };
      }),

    getGenerationLogs: protectedRouter
      .input(z.object({ jobId: z.number() }))
      .output(z.array(GENERATION_LOG_SCHEMA))
      .handler(async ({ input, context }) => {
        const logs = await context.cradle.generationLogRepository.findByJobId(input.jobId);
        return logs.map((log) => ({
          id: log.id,
          jobId: log.jobId,
          messageType: log.messageType as "milestone" | "progress",
          content: log.content,
          createdAt: log.createdAt,
        }));
      }),

    // Server-Sent Events for real-time generation updates
    generationUpdates: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .handler(async function* ({ input, context, signal }) {
        const { gameId } = input;

        const eventQueue: Array<GenerationEvent> = [];
        let unsubscribe: (() => void) | null = null;

        try {
          unsubscribe = await context.cradle.matchEventBroadcaster.subscribeToGame(
            gameId,
            (event: unknown) => {
              if (typeof event === "object" && event !== null && "type" in event) {
                const typedEvent = event as { type: string };
                if (
                  typedEvent.type === "generation_progress" ||
                  typedEvent.type === "artifact_updated" ||
                  typedEvent.type === "asset_generation_update" ||
                  typedEvent.type === "job_updated"
                ) {
                  eventQueue.push(event as GenerationEvent);
                }
              }
            },
          );

          const initialEvent: GenerationEvent = {
            type: "generation_connection",
            data: { status: "connected" },
            gameId,
            timestamp: new Date().toISOString(),
          };
          yield initialEvent;

          while (!signal?.aborted) {
            if (eventQueue.length > 0) {
              const event = eventQueue.shift();
              if (event) {
                yield event;
              }
            } else {
              await new Promise((resolve) => setTimeout(resolve, 100));
            }
          }
        } catch (error) {
          console.error(`[SSE] Error in generator for game ${gameId}:`, error);
          throw error;
        } finally {
          if (unsubscribe) {
            unsubscribe();
          }
        }
      }),
  }),
});
