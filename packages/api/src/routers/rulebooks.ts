import {
  CREATE_RULEBOOK_INPUT_SCHEMA,
  DELETE_RULEBOOK_INPUT_SCHEMA,
  RULEBOOK_SCHEMA,
  UPDATE_RULEBOOK_INPUT_SCHEMA,
} from "@fifth-door/schemas";
import { z } from "zod";
import { protectedRouter } from "../context";

export const router = protectedRouter.router({
  // Create a new rulebook
  create: protectedRouter
    .input(CREATE_RULEBOOK_INPUT_SCHEMA)
    .output(RULEBOOK_SCHEMA)
    .handler(async ({ input, context }) => {
      return await context.cradle.rulebookRepository.create({
        name: input.name,
        content: input.content,
        ownerUserId: context.user.id, // Use authenticated user as owner
      });
    }),

  // List all rulebooks for the current user
  list: protectedRouter.output(z.array(RULEBOOK_SCHEMA)).handler(async ({ context }) => {
    return await context.cradle.rulebookRepository.findByOwnerId(context.user.id);
  }),

  // Get a specific rulebook by ID
  getById: protectedRouter
    .input(z.object({ id: z.number() }))
    .output(RULEBOOK_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      const rulebook = await context.cradle.rulebookRepository.findById(input.id);

      // Only allow access to own rulebooks
      if (rulebook && rulebook.ownerUserId !== context.user.id) {
        return null;
      }

      return rulebook || null;
    }),

  // Update a rulebook
  update: protectedRouter
    .input(UPDATE_RULEBOOK_INPUT_SCHEMA)
    .output(RULEBOOK_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      // First check if the rulebook exists and belongs to the user
      const existingRulebook = await context.cradle.rulebookRepository.findById(input.id);
      if (!existingRulebook || existingRulebook.ownerUserId !== context.user.id) {
        return null;
      }

      // Update the rulebook - only pass defined values
      const updateData: Record<string, unknown> = {};

      if (input.name !== undefined) {
        updateData.name = input.name;
      }
      if (input.content !== undefined) {
        updateData.content = input.content;
      }

      await context.cradle.rulebookRepository.update(input.id, updateData);

      // Return the updated rulebook
      const updatedRulebook = await context.cradle.rulebookRepository.findById(input.id);
      return updatedRulebook || null;
    }),

  // Delete a rulebook
  delete: protectedRouter
    .input(DELETE_RULEBOOK_INPUT_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      // First check if the rulebook exists and belongs to the user
      const existingRulebook = await context.cradle.rulebookRepository.findById(input.id);
      if (!existingRulebook || existingRulebook.ownerUserId !== context.user.id) {
        return { success: false };
      }

      await context.cradle.rulebookRepository.delete(input.id);
      return { success: true };
    }),
});
