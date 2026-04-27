import { JOB_SCHEMA } from "@fifth-door/schemas";
import { z } from "zod";
import { protectedRouter } from "../context";

export const jobsRouter = protectedRouter.router({
  getById: protectedRouter
    .input(z.object({ id: z.number() }))
    .output(JOB_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      const job = await context.cradle.jobRepository.findById(input.id);
      return job ?? null;
    }),

  getByGameId: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(JOB_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      const job = await context.cradle.jobRepository.findByGameId(input.gameId);
      return job ?? null;
    }),
});
