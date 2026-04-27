import { z } from "zod";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

// JSON value schema - for JSONB fields that can contain any valid JSON
export const PRIMITIVE_SCHEMA: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(PRIMITIVE_SCHEMA),
    z.record(z.string(), PRIMITIVE_SCHEMA),
  ]),
);

export const DYNAMIC_PROPERTIES_SCHEMA = z.record(z.string(), PRIMITIVE_SCHEMA);
