import { createHash, randomBytes } from "node:crypto";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { protectedRouter } from "../context";

const SUBREDDIT_MAPPING_RESPONSE_SCHEMA = z.object({
  id: z.number(),
  subredditName: z.string(),
  gameId: z.number(),
  postName: z.string().nullable(),
  status: z.enum(["pending", "verified"]),
  createdAt: z.date(),
  updatedAt: z.date(),
  gameSlug: z.string(),
  gameTitle: z.string(),
});

const CREATE_MAPPING_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  subredditName: z
    .string()
    .min(3)
    .max(21)
    .regex(/^[a-zA-Z0-9_]+$/, "Subreddit name can only contain letters, numbers, and underscores"),
  postName: z.string().optional(),
});

const CREATE_MAPPING_RESPONSE_SCHEMA = z.object({
  mapping: SUBREDDIT_MAPPING_RESPONSE_SCHEMA,
  apiKey: z.string(),
});

function generateApiKey(): string {
  return `fd_${randomBytes(24).toString("hex")}`;
}

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

export const router = protectedRouter.router({
  getByGameId: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(SUBREDDIT_MAPPING_RESPONSE_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);

      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      if (game.ownerUserId !== context.user.id && !context.user.admin) {
        throw new ORPCError("FORBIDDEN", { message: "You do not have access to this game" });
      }

      const mapping = await context.cradle.subredditGameMappingRepository.findByGameId(
        input.gameId,
      );

      return mapping;
    }),

  create: protectedRouter
    .input(CREATE_MAPPING_INPUT_SCHEMA)
    .output(CREATE_MAPPING_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);

      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      if (game.ownerUserId !== context.user.id && !context.user.admin) {
        throw new ORPCError("FORBIDDEN", { message: "You do not own this game" });
      }

      const existingBySubreddit =
        await context.cradle.subredditGameMappingRepository.findBySubredditName(
          input.subredditName,
        );

      if (existingBySubreddit) {
        throw new ORPCError("CONFLICT", {
          message: "This subreddit is already connected to another game",
        });
      }

      const existingByGame = await context.cradle.subredditGameMappingRepository.findByGameId(
        input.gameId,
      );

      if (existingByGame) {
        throw new ORPCError("CONFLICT", {
          message: "This game is already connected to a subreddit. Disconnect it first.",
        });
      }

      const apiKey = generateApiKey();
      const apiKeyHash = hashApiKey(apiKey);

      const mapping = await context.cradle.subredditGameMappingRepository.createWithApiKey({
        subredditName: input.subredditName,
        gameId: input.gameId,
        apiKeyHash,
        postName: input.postName ?? game.title,
      });

      return {
        mapping,
        apiKey,
      };
    }),

  checkStatus: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(
      z.object({
        connected: z.boolean(),
        status: z.enum(["pending", "verified"]).nullable(),
        subredditName: z.string().nullable(),
      }),
    )
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);

      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      if (game.ownerUserId !== context.user.id && !context.user.admin) {
        throw new ORPCError("FORBIDDEN", { message: "You do not have access to this game" });
      }

      const mapping = await context.cradle.subredditGameMappingRepository.findByGameId(
        input.gameId,
      );

      if (!mapping) {
        return {
          connected: false,
          status: null,
          subredditName: null,
        };
      }

      return {
        connected: true,
        status: mapping.status,
        subredditName: mapping.subredditName,
      };
    }),

  disconnect: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);

      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      if (game.ownerUserId !== context.user.id && !context.user.admin) {
        throw new ORPCError("FORBIDDEN", { message: "You do not own this game" });
      }

      await context.cradle.subredditGameMappingRepository.deleteByGameId(input.gameId);

      return { success: true };
    }),

  regenerateApiKey: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.object({ apiKey: z.string() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);

      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      if (game.ownerUserId !== context.user.id && !context.user.admin) {
        throw new ORPCError("FORBIDDEN", { message: "You do not own this game" });
      }

      const mapping = await context.cradle.subredditGameMappingRepository.findByGameId(
        input.gameId,
      );

      if (!mapping) {
        throw new ORPCError("NOT_FOUND", { message: "No Reddit connection found for this game" });
      }

      const apiKey = generateApiKey();
      const apiKeyHash = hashApiKey(apiKey);

      await context.cradle.database
        .updateTable("subredditGameMappings")
        .set({
          apiKeyHash,
          status: "pending",
          updatedAt: new Date(),
        })
        .where("id", "=", mapping.id)
        .execute();

      return { apiKey };
    }),
});
