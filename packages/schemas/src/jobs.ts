import z from "zod";

export const JOB_SCHEMA = z.object({
  id: z.number(),
  type: z.string(),
  status: z.string(),
  gameId: z.number().nullable(), // Can be null in database
  currentStep: z.string().nullable(),
  totalSteps: z.number().nullable(),
  completedSteps: z.number().nullable(),
  progress: z.number().nullable(),
  error: z.string().nullable(),
  result: z.unknown().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  completedAt: z.date().nullable(),
});

// Job schema for LEFT JOIN results - all fields are nullable when no job exists
export const JOB_FROM_JOIN_SCHEMA = z.object({
  id: z.number(),
  type: z.string().nullable(), // Nullable during LEFT JOIN
  status: z.string().nullable(), // Nullable during LEFT JOIN
  gameId: z.number().nullable(), // Always nullable
  currentStep: z.string().nullable(),
  totalSteps: z.number().nullable(),
  completedSteps: z.number().nullable(),
  progress: z.number().nullable(),
  error: z.string().nullable(),
  result: z.unknown().nullable(),
  createdAt: z.date().nullable(), // Nullable during LEFT JOIN
  updatedAt: z.date().nullable(), // Nullable during LEFT JOIN
  completedAt: z.date().nullable(),
});

export const CREATE_JOB_SCHEMA = z.object({
  externalId: z.string(),
  type: z.string(),
  status: z.string(),
  gameId: z.number(),
  currentStep: z.string(),
  totalSteps: z.number(),
  completedSteps: z.number(),
  progress: z.number(),
});

export type Job = z.infer<typeof JOB_SCHEMA>;
export type JobFromJoin = z.infer<typeof JOB_FROM_JOIN_SCHEMA>;
export type CreateJob = z.infer<typeof CREATE_JOB_SCHEMA>;
