import { z } from "zod";

export const ACHIEVEMENT_ITEM_SCHEMA = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  earned: z.boolean(),
  earnedAt: z.date().nullish(),
});

export type AchievementItem = z.infer<typeof ACHIEVEMENT_ITEM_SCHEMA>;

export const ACHIEVEMENTS_LIST_OUTPUT_SCHEMA = z.object({
  achievements: z.array(ACHIEVEMENT_ITEM_SCHEMA),
});

export type AchievementsList = z.infer<typeof ACHIEVEMENTS_LIST_OUTPUT_SCHEMA>;
