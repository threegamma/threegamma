import { GAME_SCHEMA } from "@fifth-door/schemas";
import { z } from "zod";
import { protectedRouter } from "../context";
import { withManifestFields, withSignedUrls } from "./game";

export const savedGamesRouter = protectedRouter.router({
  save: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.savedGameRepository.save(context.user.id, input.gameId);
      return { success: true };
    }),

  unsave: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.savedGameRepository.unsave(context.user.id, input.gameId);
      return { success: true };
    }),

  list: protectedRouter.output(z.array(GAME_SCHEMA)).handler(async ({ context }) => {
    const saved = await context.cradle.savedGameRepository.list(context.user.id);
    if (saved.length === 0) return [];

    const gameIds = saved.map((s) => s.gameId);
    const games = await context.cradle.gameRepository.findByIds(gameIds);
    const gameById = new Map(games.map((g) => [g.id, g]));

    const ordered = gameIds
      .map((id) => gameById.get(id))
      .filter((g): g is NonNullable<typeof g> => g != null);

    return await Promise.all(
      ordered.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
    );
  }),
});
