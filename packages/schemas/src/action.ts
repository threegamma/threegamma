import { z } from "zod";

// Action parameter schema
export const ACTION_PARAMETER_SCHEMA = z.object({
  name: z.string(),
  type: z.enum(["text", "number", "boolean", "hidden"]),
  multiple: z.boolean().optional().default(false),
  label: z.string().optional(),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  required: z.boolean().optional().default(true),
  min: z.number().optional(),
  max: z.number().optional(),
  minSelections: z.number().optional(),
  maxSelections: z.number().optional(),
  allowDuplicates: z.boolean().optional(),
});

// Action descriptor schema
export const ACTION_DESCRIPTOR_SCHEMA = z.object({
  name: z.string(),
  label: z.string(),
  description: z.string().optional(),
  enabled: z.boolean().optional(),
  params: z.union([z.array(ACTION_PARAMETER_SCHEMA), z.object({})]).transform((params) => {
    return Array.isArray(params) ? params : [];
  }),
});

// Export types
export type ActionDescriptor = z.infer<typeof ACTION_DESCRIPTOR_SCHEMA>;
export type ActionParameter = z.infer<typeof ACTION_PARAMETER_SCHEMA>;
