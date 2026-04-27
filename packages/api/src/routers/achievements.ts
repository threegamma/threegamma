import { ACHIEVEMENTS_LIST_OUTPUT_SCHEMA } from "@fifth-door/schemas";
import { protectedRouter } from "../context";
import { ACHIEVEMENTS } from "../lib/achievements";

export const achievementsRouter = protectedRouter.router({
  list: protectedRouter.output(ACHIEVEMENTS_LIST_OUTPUT_SCHEMA).handler(async ({ context }) => {
    const { userAchievementRepository } = context.cradle;
    const earned = await userAchievementRepository.findByUserId(context.user.id);
    const earnedMap = new Map(earned.map((e) => [e.achievementSlug, e.earnedAt]));

    return {
      achievements: ACHIEVEMENTS.map((a) => ({
        slug: a.slug,
        name: a.name,
        description: a.description,
        earned: earnedMap.has(a.slug),
        earnedAt: earnedMap.get(a.slug) ?? null,
      })),
    };
  }),
});
