import { z } from "zod";

export const PLAY_STYLE_SCHEMA = z.enum(["standard", "daily"]);

export type PlayStyle = z.infer<typeof PLAY_STYLE_SCHEMA>;
