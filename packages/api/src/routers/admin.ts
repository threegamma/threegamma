import { generateCoverArtImage } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { GameManifestDb, PlayStyle } from "@fifth-door/schemas";
import {
  ADMIN_METABASE_EMBED_URL_INPUT_SCHEMA,
  ADMIN_METABASE_EMBED_URL_SCHEMA,
  ADMIN_USER_DETAIL_INPUT_SCHEMA,
  ADMIN_USER_DETAIL_SCHEMA,
  ADMIN_USER_SEARCH_INPUT_SCHEMA,
  ADMIN_USER_SEARCH_RESPONSE_SCHEMA,
  GAME_SCHEMA,
} from "@fifth-door/schemas";
import { ORPCError } from "@orpc/server";
import jwt from "jsonwebtoken";
import { sql } from "kysely";
import { z } from "zod";
import type { APIContainer } from "../container";
import { protectedRouter } from "../context";
import { withManifestFields, withSignedUrls } from "./game";

async function syncPlayStyleFromTags(
  cradle: {
    gameRepository: APIContainer["gameRepository"];
    gameTagRepository: APIContainer["gameTagRepository"];
  },
  gameId: number,
) {
  const game = await cradle.gameRepository.findById(gameId);
  if (!game) return;
  const tags = await cradle.gameTagRepository.getTagsForGame(gameId);
  const hasDailyTag = tags.some((tag) => tag.toLowerCase() === "daily");
  const playStyle: PlayStyle = hasDailyTag ? "daily" : "standard";
  const manifest = (game.manifest ?? {}) as GameManifestDb;
  await cradle.gameRepository.updateGameMetadata(gameId, {
    manifest: { ...manifest, playStyle },
  });
}

// Admin-only middleware
const adminRouter = protectedRouter.use(async ({ context, next }) => {
  if (!context.user.admin) {
    throw new ORPCError("FORBIDDEN", { message: "Admin access required" });
  }
  return next();
});

const ADMIN_GAME_SCHEMA = GAME_SCHEMA.extend({
  builderSessionId: z.string().nullable(),
});

const SUBREDDIT_MAPPING_SCHEMA = z.object({
  id: z.number(),
  subredditName: z.string(),
  gameId: z.number(),
  postName: z.string().nullable(),
  metadata: z.unknown().nullable(),
  status: z.enum(["pending", "verified"]),
  createdAt: z.date(),
  updatedAt: z.date(),
  gameSlug: z.string(),
  gameTitle: z.string(),
});

const CREATE_SUBREDDIT_MAPPING_INPUT_SCHEMA = z.object({
  subredditName: z.string().min(1),
  gameId: z.number(),
  postName: z.string().nullable().optional(),
});

const UPDATE_SUBREDDIT_MAPPING_INPUT_SCHEMA = z.object({
  id: z.number(),
  gameId: z.number().optional(),
  postName: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

const DEPRECATED_ADMIN_STATS_INPUT_SCHEMA = z.object({
  days: z.number().int().min(1).max(365).optional(),
});

function getMetabaseEmbedConfig() {
  const siteUrl = process.env.METABASE_URL?.trim();
  const secret = process.env.METABASE_EMBEDDING_SECRET_KEY?.trim();

  if (!siteUrl || !secret) {
    throw new ORPCError("INTERNAL_SERVER_ERROR", {
      message:
        "Metabase embed is not configured. Expected METABASE_URL and METABASE_EMBEDDING_SECRET_KEY.",
    });
  }

  return { siteUrl, secret };
}

function buildMetabaseEmbedUrl(dashboardId: number) {
  const { siteUrl, secret } = getMetabaseEmbedConfig();
  const exp = Math.floor(Date.now() / 1000) + 60 * 10;

  const token = jwt.sign(
    {
      resource: { dashboard: dashboardId },
      params: {},
      exp,
    },
    secret,
  );

  const normalizedSiteUrl = siteUrl.replace(/\/+$/, "");
  return `${normalizedSiteUrl}/embed/dashboard/${token}#bordered=false&titled=false&downloads=false`;
}

export const router = adminRouter.router({
  dashboardStats: adminRouter
    .input(DEPRECATED_ADMIN_STATS_INPUT_SCHEMA.optional())
    .handler(async () => {
      throw new ORPCError("BAD_REQUEST", {
        message:
          "admin.dashboardStats has been removed. Use admin.metabaseKpiDashboardEmbedUrl and Metabase dashboards instead.",
      });
    }),

  metabaseKpiDashboardEmbedUrl: adminRouter
    .input(ADMIN_METABASE_EMBED_URL_INPUT_SCHEMA)
    .output(ADMIN_METABASE_EMBED_URL_SCHEMA)
    .handler(async ({ input }) => {
      try {
        return { url: buildMetabaseEmbedUrl(input.dashboardId) };
      } catch (error) {
        logger.error("Failed to build Metabase embed URL", { error });
        if (error instanceof ORPCError) {
          throw error;
        }

        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: "Failed to build Metabase embed URL.",
        });
      }
    }),

  searchUsers: adminRouter
    .input(ADMIN_USER_SEARCH_INPUT_SCHEMA.optional())
    .output(ADMIN_USER_SEARCH_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const query = input?.query?.trim() ?? "";
      const limit = input?.limit ?? 20;

      let dbQuery = context.cradle.database
        .selectFrom("user as u")
        .leftJoin("session as s", "s.userId", "u.id")
        .leftJoin("games as g", "g.ownerUserId", "u.id")
        .leftJoin("matchResults as mr", "mr.userId", "u.id")
        .select([
          "u.id as userId",
          "u.email",
          "u.name",
          "u.username",
          "u.admin",
          "u.createdAt",
          sql<Date | null>`max(s.updated_at)`.as("lastActiveAt"),
          sql<number>`count(distinct "g"."id")::int`.as("totalGames"),
          sql<number>`count(distinct case when g.published_game_version_id is not null then g.id end)::int`.as(
            "publishedGames",
          ),
          sql<number>`count(distinct "mr"."id")::int`.as("totalMatchesPlayed"),
        ])
        .groupBy(["u.id", "u.email", "u.name", "u.username", "u.admin", "u.createdAt"])
        .orderBy("u.createdAt", "desc")
        .limit(limit);

      if (query.length > 0) {
        dbQuery = dbQuery.where((eb) =>
          eb.or([
            eb("u.email", "ilike", `%${query}%`),
            eb("u.name", "ilike", `%${query}%`),
            eb("u.username", "ilike", `%${query}%`),
            eb("u.id", "=", query),
          ]),
        );
      }

      const results = await dbQuery.execute();

      return results.map((row) => ({
        userId: row.userId,
        email: row.email,
        name: row.name,
        username: row.username,
        admin: row.admin,
        createdAt: row.createdAt,
        lastActiveAt: row.lastActiveAt,
        totalGames: Number(row.totalGames ?? 0),
        publishedGames: Number(row.publishedGames ?? 0),
        totalMatchesPlayed: Number(row.totalMatchesPlayed ?? 0),
      }));
    }),

  userDetail: adminRouter
    .input(ADMIN_USER_DETAIL_INPUT_SCHEMA)
    .output(ADMIN_USER_DETAIL_SCHEMA)
    .handler(async ({ input, context }) => {
      const user = await context.cradle.database
        .selectFrom("user")
        .select(["id", "email", "name", "username", "admin", "createdAt"])
        .where("id", "=", input.userId)
        .executeTakeFirst();

      if (!user) {
        throw new ORPCError("NOT_FOUND", { message: "User not found" });
      }

      const [
        lastActiveAtResult,
        totalSessionsResult,
        totalGamesResult,
        publishedGamesResult,
        totalMatchesPlayedResult,
        completedMatchesPlayedResult,
        totalMatchesOnCreatedGamesResult,
        recentSessions,
        recentCreatedGames,
        recentPublishedGames,
        recentPlayedMatches,
      ] = await Promise.all([
        context.cradle.database
          .selectFrom("session")
          .select(sql<Date | null>`max(updated_at)`.as("lastActiveAt"))
          .where("userId", "=", input.userId)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("session")
          .select(sql<number>`count(*)::int`.as("count"))
          .where("userId", "=", input.userId)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("games")
          .select(sql<number>`count(*)::int`.as("count"))
          .where("ownerUserId", "=", input.userId)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("games")
          .select(sql<number>`count(*)::int`.as("count"))
          .where("ownerUserId", "=", input.userId)
          .where("publishedGameVersionId", "is not", null)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("matchResults")
          .select(sql<number>`count(*)::int`.as("count"))
          .where("userId", "=", input.userId)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("matchResults")
          .innerJoin("matches", "matches.id", "matchResults.matchId")
          .select(sql<number>`count(*)::int`.as("count"))
          .where("matchResults.userId", "=", input.userId)
          .where("matches.status", "=", "completed")
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("games")
          .innerJoin("gameVersions", "gameVersions.gameId", "games.id")
          .innerJoin("matches", "matches.gameVersionId", "gameVersions.id")
          .select(sql<number>`count("matches"."id")::int`.as("count"))
          .where("games.ownerUserId", "=", input.userId)
          .executeTakeFirstOrThrow(),
        context.cradle.database
          .selectFrom("session")
          .select(["createdAt"])
          .where("userId", "=", input.userId)
          .orderBy("createdAt", "desc")
          .limit(5)
          .execute(),
        context.cradle.database
          .selectFrom("games")
          .select(["createdAt", "title"])
          .where("ownerUserId", "=", input.userId)
          .orderBy("createdAt", "desc")
          .limit(5)
          .execute(),
        context.cradle.database
          .selectFrom("games")
          .select(["updatedAt", "title"])
          .where("ownerUserId", "=", input.userId)
          .where("publishedGameVersionId", "is not", null)
          .orderBy("updatedAt", "desc")
          .limit(5)
          .execute(),
        context.cradle.database
          .selectFrom("matchResults")
          .innerJoin("matches", "matches.id", "matchResults.matchId")
          .innerJoin("gameVersions", "gameVersions.id", "matches.gameVersionId")
          .innerJoin("games", "games.id", "gameVersions.gameId")
          .select(["matchResults.createdAt", "games.title"])
          .where("matchResults.userId", "=", input.userId)
          .orderBy("matchResults.createdAt", "desc")
          .limit(5)
          .execute(),
      ]);

      const recentActivity = [
        ...recentSessions.map((row) => ({
          type: "session" as const,
          createdAt: row.createdAt,
          label: "Started a new session",
        })),
        ...recentCreatedGames.map((row) => ({
          type: "game_created" as const,
          createdAt: row.createdAt,
          label: `Created game "${row.title}"`,
        })),
        ...recentPublishedGames.map((row) => ({
          type: "game_published" as const,
          createdAt: row.updatedAt,
          label: `Published game "${row.title}"`,
        })),
        ...recentPlayedMatches.map((row) => ({
          type: "match_played" as const,
          createdAt: row.createdAt,
          label: `Played "${row.title}"`,
        })),
      ]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 20);

      return {
        userId: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        admin: user.admin,
        createdAt: user.createdAt,
        lastActiveAt: lastActiveAtResult.lastActiveAt,
        totalSessions: Number(totalSessionsResult.count ?? 0),
        totalGames: Number(totalGamesResult.count ?? 0),
        publishedGames: Number(publishedGamesResult.count ?? 0),
        totalMatchesPlayed: Number(totalMatchesPlayedResult.count ?? 0),
        completedMatchesPlayed: Number(completedMatchesPlayedResult.count ?? 0),
        totalMatchesOnCreatedGames: Number(totalMatchesOnCreatedGamesResult.count ?? 0),
        recentActivity,
      };
    }),

  listGalleryEntries: adminRouter
    .input(
      z
        .object({
          search: z.string().optional(),
          limit: z.number().default(200),
          offset: z.number().default(0),
          includeSystemOwned: z.boolean().default(false),
        })
        .optional(),
    )
    .output(
      z.object({
        games: z.array(ADMIN_GAME_SCHEMA),
        orphanSessions: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            creatorUsername: z.string().nullable(),
            updatedAt: z.date(),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      const rawGames = await context.cradle.gameRepository.findAllForAdmin(input);
      const games = await Promise.all(
        rawGames.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
      );

      const orphanConversations = await context.cradle.database
        .selectFrom("conversations")
        .select([
          "conversations.id",
          "conversations.publicId",
          "conversations.metadata",
          "conversations.updatedAt",
        ])
        .where("conversations.type", "=", "builder")
        .where("conversations.status", "=", "active")
        .where("conversations.gameId", "is", null)
        .orderBy("conversations.updatedAt", "desc")
        .execute();

      let orphanSessions: {
        id: string;
        title: string;
        creatorUsername: string | null;
        updatedAt: Date;
      }[] = [];

      if (orphanConversations.length > 0) {
        const conversationIds = orphanConversations.map((c) => c.id);

        const [firstMessages, creatorUsers] = await Promise.all([
          context.cradle.database
            .selectFrom("loomMessages")
            .select(["sessionId", "content"])
            .where("sessionId", "in", conversationIds)
            .where("role", "=", "user")
            .orderBy("createdAt", "asc")
            .execute(),
          (() => {
            const userIds = [
              ...new Set(
                orphanConversations
                  .map((c) => (c.metadata as { userId?: string } | null)?.userId)
                  .filter((id): id is string => Boolean(id)),
              ),
            ];
            if (userIds.length === 0) return Promise.resolve([]);
            return context.cradle.database
              .selectFrom("user")
              .select(["id", "username"])
              .where("id", "in", userIds)
              .execute();
          })(),
        ]);

        const firstMessageBySessionId = new Map<number, string>();
        for (const row of firstMessages) {
          if (!firstMessageBySessionId.has(row.sessionId)) {
            firstMessageBySessionId.set(row.sessionId, row.content);
          }
        }
        const usernameById = new Map(creatorUsers.map((u) => [u.id, u.username ?? ""]));

        orphanSessions = orphanConversations.map((conv) => {
          const metadata = conv.metadata as { userId?: string } | null;
          const creatorUserId = metadata?.userId ?? "";
          const content = firstMessageBySessionId.get(conv.id);
          const title = content
            ? content.slice(0, 50) + (content.length > 50 ? "..." : "")
            : "New Chat";

          return {
            id: conv.publicId,
            title,
            creatorUsername: usernameById.get(creatorUserId) ?? null,
            updatedAt: conv.updatedAt,
          };
        });
      }

      return { games, orphanSessions };
    }),

  setGameVisibility: adminRouter
    .input(
      z.object({
        gameId: z.number(),
        visibility: z.enum(["draft", "published", "featured"]),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      switch (input.visibility) {
        case "draft":
          await context.cradle.gameRepository.updatePublishedGameVersionId(input.gameId, null);
          await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
            remixable: false,
          });
          break;
        case "published":
          if (game.publishedGameVersionId == null) {
            const activeVersion = await context.cradle.gameRepository.findLatestActiveWithFiles(
              input.gameId,
            );
            if (!activeVersion) {
              throw new ORPCError("BAD_REQUEST", {
                message: "Game has no built version to publish",
              });
            }
            await context.cradle.gameRepository.updatePublishedGameVersionId(
              input.gameId,
              activeVersion.id,
            );
          }
          await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
            remixable: false,
          });
          break;
        case "featured":
          if (game.publishedGameVersionId == null) {
            const activeVersion = await context.cradle.gameRepository.findLatestActiveWithFiles(
              input.gameId,
            );
            if (!activeVersion) {
              throw new ORPCError("BAD_REQUEST", {
                message: "Game has no built version to publish",
              });
            }
            await context.cradle.gameRepository.updatePublishedGameVersionId(
              input.gameId,
              activeVersion.id,
            );
          }
          await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
            remixable: true,
          });
          break;
      }

      return { success: true };
    }),

  generateCoverImageUploadUrl: adminRouter
    .input(
      z.object({
        gameId: z.number(),
        contentType: z.string(),
      }),
    )
    .output(
      z.object({
        uploadUrl: z.string(),
        coverImageUrl: z.string(),
      }),
    )
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      const extension = input.contentType.split("/")[1];
      const key = `games/${input.gameId}/cover.${extension}`;
      const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(
        key,
        input.contentType,
      );
      const coverImageUrl = context.cradle.s3Service.getAssetUrl(key);

      return { uploadUrl, coverImageUrl };
    }),

  confirmCoverImageUpload: adminRouter
    .input(
      z.object({
        gameId: z.number(),
        coverImageUrl: z.string(),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
        coverImageUrl: input.coverImageUrl,
      });

      return { success: true };
    }),

  generateCoverImageWithAI: adminRouter
    .input(
      z.object({
        gameId: z.number(),
        customDescription: z.string().optional(),
      }),
    )
    .output(z.object({ coverImageUrl: z.string() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      logger.info(`Generating cover art for game ${input.gameId}: ${game.title}`);

      const response = await generateCoverArtImage({
        gameTitle: game.title,
        gameDescription: game.subtitle,
        visualElements: input.customDescription,
      });

      if (!response.b64_json) {
        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: "Failed to generate cover art: no image data returned",
        });
      }

      // Upload the generated image to S3
      const imageBuffer = Buffer.from(response.b64_json, "base64");
      const key = `games/${input.gameId}/cover.png`;
      const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(key, "image/png");

      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: imageBuffer,
      });

      if (!uploadResponse.ok) {
        throw new ORPCError("INTERNAL_SERVER_ERROR", {
          message: `Failed to upload generated cover art: ${uploadResponse.status}`,
        });
      }

      const coverImageUrl = context.cradle.s3Service.getAssetUrl(key);
      await context.cradle.gameRepository.updateGameMetadata(input.gameId, { coverImageUrl });

      return { coverImageUrl };
    }),

  setGameFeatured: adminRouter
    .input(z.object({ gameId: z.number(), featured: z.boolean() }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
        remixable: input.featured,
      });
      return { success: true };
    }),

  subredditGameMappings: adminRouter.router({
    list: adminRouter.output(z.array(SUBREDDIT_MAPPING_SCHEMA)).handler(async ({ context }) => {
      const mappings = await context.cradle.subredditGameMappingRepository.findAll();
      return mappings;
    }),

    create: adminRouter
      .input(CREATE_SUBREDDIT_MAPPING_INPUT_SCHEMA)
      .output(SUBREDDIT_MAPPING_SCHEMA)
      .handler(async ({ input, context }) => {
        // Check if mapping already exists for this subreddit
        const existing = await context.cradle.subredditGameMappingRepository.findBySubredditName(
          input.subredditName,
        );

        if (existing) {
          throw new ORPCError("CONFLICT", { message: "Mapping already exists for this subreddit" });
        }

        const created = await context.cradle.subredditGameMappingRepository.create({
          subredditName: input.subredditName,
          gameId: input.gameId,
          postName: input.postName ?? null,
        });

        return created;
      }),

    update: adminRouter
      .input(UPDATE_SUBREDDIT_MAPPING_INPUT_SCHEMA)
      .output(SUBREDDIT_MAPPING_SCHEMA)
      .handler(async ({ input, context }) => {
        const { id, ...updateData } = input;
        const updated = await context.cradle.subredditGameMappingRepository.update(id, updateData);

        if (!updated) {
          throw new ORPCError("NOT_FOUND", { message: "Subreddit mapping not found" });
        }

        return updated;
      }),

    delete: adminRouter
      .input(z.object({ id: z.number() }))
      .output(z.void())
      .handler(async ({ input, context }) => {
        await context.cradle.subredditGameMappingRepository.delete(input.id);
      }),
  }),

  addGameTag: adminRouter
    .input(z.object({ gameId: z.number(), tag: z.string().min(1) }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.gameTagRepository.addTag(input.gameId, input.tag);
      await syncPlayStyleFromTags(context.cradle, input.gameId);

      return { success: true };
    }),

  removeGameTag: adminRouter
    .input(z.object({ gameId: z.number(), tag: z.string().min(1) }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.gameTagRepository.removeTag(input.gameId, input.tag);
      await syncPlayStyleFromTags(context.cradle, input.gameId);

      return { success: true };
    }),

  listGameTags: adminRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.array(z.string()))
    .handler(async ({ input, context }) => {
      return await context.cradle.gameTagRepository.getTagsForGame(input.gameId);
    }),

  confirmRedditPublished: adminRouter
    .input(z.object({ gameId: z.number() }))
    .output(z.object({ success: z.boolean(), versionNumber: z.number() }))
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) {
        throw new Error("Game not found");
      }
      if (!game.publishedGameVersionId) {
        throw new Error("Game must be published first");
      }

      await context.cradle.database
        .updateTable("games")
        .set({
          redditPublishedGameVersionId: game.publishedGameVersionId,
          sentForRedditPublishing: false,
          updatedAt: new Date(),
        })
        .where("id", "=", input.gameId)
        .execute();

      const publishedVersion = await context.cradle.gameVersionRepository.findById(
        game.publishedGameVersionId,
      );

      return { success: true, versionNumber: publishedVersion?.version ?? 0 };
    }),
});
