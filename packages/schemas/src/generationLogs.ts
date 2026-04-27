import { z } from "zod";

export const GENERATION_LOG_SCHEMA = z.object({
  id: z.number(),
  jobId: z.number(),
  messageType: z.enum(["milestone", "progress"]),
  content: z.string(),
  createdAt: z.date(),
});

export type GenerationLog = z.infer<typeof GENERATION_LOG_SCHEMA>;
