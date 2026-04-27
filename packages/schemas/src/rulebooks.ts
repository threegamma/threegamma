import z from "zod";

export const RULEBOOK_SCHEMA = z.object({
  id: z.number(),
  name: z.string(),
  content: z.string(),
  ownerUserId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const CREATE_RULEBOOK_INPUT_SCHEMA = z.object({
  name: z.string().min(1, "Name is required"),
  content: z.string().min(1, "Content is required"),
});

export const UPDATE_RULEBOOK_INPUT_SCHEMA = z.object({
  id: z.number(),
  name: z.string().optional(),
  content: z.string().optional(),
});

export const DELETE_RULEBOOK_INPUT_SCHEMA = z.object({
  id: z.number(),
});

export const RULEBOOK_ENTRY_POINT_SCHEMA = z.enum(["remix", "existing", "new"]);

export type Rulebook = z.infer<typeof RULEBOOK_SCHEMA>;
export type CreateRulebookInput = z.infer<typeof CREATE_RULEBOOK_INPUT_SCHEMA>;
export type UpdateRulebookInput = z.infer<typeof UPDATE_RULEBOOK_INPUT_SCHEMA>;
export type DeleteRulebookInput = z.infer<typeof DELETE_RULEBOOK_INPUT_SCHEMA>;
export type RulebookEntryPoint = z.infer<typeof RULEBOOK_ENTRY_POINT_SCHEMA>;
