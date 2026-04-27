import {
  CARD_DECK_CONTENT_SCHEMA,
  CHALLENGE_CONTENT_SCHEMA,
  CONTENT_SCHEMA_TYPE_SCHEMA,
  CREATE_SUBMISSION_INPUT_SCHEMA,
  GAME_CONTENT_DATA_SCHEMA,
} from "@fifth-door/schemas";
import { z } from "zod";
import { protectedRouter } from "../context";

// Schema for legacy dynamic table queries
const whereFilterSchema = z.object({
  field: z.string(),
  op: z.enum(["=", "!=", ">", "<", ">=", "<=", "IN", "LIKE"]),
  value: z.unknown(),
});

export const gameContentRouter = protectedRouter.router({
  // Get content for a game (by slug, optionally by date for daily games)
  getContent: protectedRouter
    .input(
      z.object({
        gameSlug: z.string(),
        date: z.string().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const content = await context.cradle.gameContentRepository.getForGame(
        input.gameSlug,
        input.date,
      );

      if (!content) {
        return null;
      }

      return {
        id: content.id,
        gameSlug: content.gameSlug,
        schemaType: content.schemaType,
        schemaVersion: content.schemaVersion,
        date: content.date,
        content: GAME_CONTENT_DATA_SCHEMA.parse(content.content),
        createdAt: content.createdAt,
      };
    }),

  // Check if a game has any content (static or daily) - used by remix flow
  hasContent: protectedRouter
    .input(
      z.object({
        gameSlug: z.string(),
      }),
    )
    .handler(async ({ input, context }) => {
      const content = await context.cradle.gameContentRepository.getTemplateContent(input.gameSlug);
      return { hasContent: !!content };
    }),

  // Upsert content (create or update) - requires game ownership
  upsertContent: protectedRouter
    .input(
      z.object({
        gameSlug: z.string().min(1, "Game slug is required"),
        schemaType: CONTENT_SCHEMA_TYPE_SCHEMA,
        schemaVersion: z.number().optional(),
        date: z.string().nullish(),
        content: GAME_CONTENT_DATA_SCHEMA,
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify game ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("slug", "=", input.gameSlug)
        .where("ownerUserId", "=", context.user.id)
        .select(["id"])
        .executeTakeFirst();

      if (!game) {
        throw new Error("Game not found or you don't have permission to modify it");
      }

      // Validate content matches schema type
      if (input.schemaType === "card_deck") {
        CARD_DECK_CONTENT_SCHEMA.parse(input.content);
      } else if (input.schemaType === "challenge") {
        CHALLENGE_CONTENT_SCHEMA.parse(input.content);
      }

      const result = await context.cradle.gameContentRepository.upsert({
        gameSlug: input.gameSlug,
        schemaType: input.schemaType,
        schemaVersion: input.schemaVersion,
        date: input.date ?? null,
        content: input.content,
      });

      return {
        id: result.id,
        gameSlug: result.gameSlug,
        schemaType: result.schemaType,
        schemaVersion: result.schemaVersion,
        date: result.date,
        createdAt: result.createdAt,
      };
    }),

  // Create or update a submission
  createSubmission: protectedRouter
    .input(CREATE_SUBMISSION_INPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      // Server sets the user ID - never trust client input
      const result = await context.cradle.gameContentRepository.upsertSubmission({
        gameSlug: input.gameSlug,
        userId: context.user.id,
        targetDate: input.targetDate,
        content: input.content,
      });

      return {
        id: result.id,
        gameSlug: result.gameSlug,
        targetDate: result.targetDate,
        createdAt: result.createdAt,
      };
    }),

  // Get user's submission for a game and date
  getSubmission: protectedRouter
    .input(
      z.object({
        gameSlug: z.string(),
        targetDate: z.string(),
      }),
    )
    .handler(async ({ input, context }) => {
      const submission = await context.cradle.gameContentRepository.getSubmission(
        input.gameSlug,
        context.user.id,
        input.targetDate,
      );

      if (!submission) {
        return null;
      }

      return {
        id: submission.id,
        gameSlug: submission.gameSlug,
        targetDate: submission.targetDate,
        content: submission.content,
        createdAt: submission.createdAt,
      };
    }),

  // Check if user has already submitted
  hasSubmitted: protectedRouter
    .input(
      z.object({
        gameSlug: z.string(),
        targetDate: z.string(),
      }),
    )
    .handler(async ({ input, context }) => {
      const hasSubmitted = await context.cradle.gameContentRepository.hasSubmitted(
        input.gameSlug,
        context.user.id,
        input.targetDate,
      );

      return { hasSubmitted };
    }),

  // List submissions for a game (owner only), optionally filtered by date
  listSubmissions: protectedRouter
    .input(
      z.object({
        gameSlug: z.string().min(1),
        targetDate: z.string().optional(),
        limit: z.number().min(1).max(200).optional(),
        offset: z.number().min(0).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify game ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("slug", "=", input.gameSlug)
        .where("ownerUserId", "=", context.user.id)
        .select(["id"])
        .executeTakeFirst();

      if (!game) {
        throw new Error("Game not found or you don't have permission to view submissions");
      }

      return await context.cradle.gameContentRepository.listSubmissions({
        gameSlug: input.gameSlug,
        targetDate: input.targetDate,
        limit: input.limit,
        offset: input.offset,
      });
    }),

  // List content dates for a game (owner only) - used for browsing daily content
  listContentDates: protectedRouter
    .input(
      z.object({
        gameSlug: z.string().min(1),
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify game ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("slug", "=", input.gameSlug)
        .where("ownerUserId", "=", context.user.id)
        .select(["id"])
        .executeTakeFirst();

      if (!game) {
        throw new Error("Game not found or you don't have permission to view content dates");
      }

      const dates = await context.cradle.gameContentRepository.listContentDates(input.gameSlug);
      return { dates };
    }),

  // ============================================================================
  // LEGACY ENDPOINTS (for backward compatibility with old per-game tables)
  // These should be deprecated once all games migrate to the new system
  // ============================================================================

  // Legacy: Query any per-game table dynamically
  query: protectedRouter
    .input(
      z.object({
        gameId: z.number(),
        table: z.string(),
        where: z.array(whereFilterSchema).optional(),
        orderBy: z
          .object({
            field: z.string(),
            direction: z.enum(["asc", "desc"]),
          })
          .optional(),
        limit: z.number().max(1000).optional(),
        offset: z.number().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify game ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("id", "=", input.gameId)
        .where("ownerUserId", "=", context.user.id)
        .select(["persistenceTables"])
        .executeTakeFirst();

      if (!game?.persistenceTables) {
        throw new Error("Game has no persistence tables");
      }

      const tables = game.persistenceTables as Record<string, unknown>;
      const tableSchema = tables[input.table];
      if (!tableSchema) {
        throw new Error(`Table ${input.table} not found`);
      }

      const tableName = (tableSchema as Record<string, unknown>).tableName as string;

      // Build base query with filters
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic persistence tables not in schema
      let baseQuery = context.cradle.database.selectFrom(tableName as any);

      // Apply filters to base query
      if (input.where) {
        for (const filter of input.where) {
          // Dynamic operators require 'as any' since Kysely validates operators at compile time
          // biome-ignore lint/suspicious/noExplicitAny: Dynamic filter operators from runtime data
          baseQuery = baseQuery.where(filter.field, filter.op as any, filter.value);
        }
      }

      // Build data query with all columns
      let dataQuery = baseQuery.selectAll();

      // Apply ordering to data query
      if (input.orderBy) {
        dataQuery = dataQuery.orderBy(input.orderBy.field, input.orderBy.direction);
      }

      // Build separate count query (no selectAll, just count)
      // biome-ignore lint/suspicious/noExplicitAny: Expression builder for dynamic table
      const countQuery = baseQuery.select((eb: any) => eb.fn.countAll().as("count"));

      // Execute both queries in parallel
      const [rows, countResult] = await Promise.all([
        dataQuery
          .limit(input.limit || 50)
          .offset(input.offset || 0)
          .execute(),
        countQuery.executeTakeFirst(),
      ]);

      return {
        rows,
        total: Number((countResult as { count?: number })?.count || 0),
        hasMore: rows.length === (input.limit || 50),
      };
    }),

  // Legacy: Upsert to any per-game table dynamically
  upsert: protectedRouter
    .input(
      z.object({
        gameId: z.number(),
        table: z.string(),
        data: z.record(z.string(), z.unknown()),
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("id", "=", input.gameId)
        .where("ownerUserId", "=", context.user.id)
        .select(["persistenceTables"])
        .executeTakeFirst();

      if (!game?.persistenceTables) {
        throw new Error("Game has no persistence tables");
      }

      const tables = game.persistenceTables as Record<string, unknown>;
      const tableSchema = tables[input.table] as Record<string, unknown> | undefined;
      if (!tableSchema) {
        throw new Error(`Table ${input.table} not found`);
      }

      const tableName = tableSchema.tableName as string;
      const columns = (tableSchema.columns as Array<{ name: string; type: string }>) || [];

      // Convert JSONB fields to JSON strings for PostgreSQL
      const prepareData = (data: Record<string, unknown>) => {
        const prepared: Record<string, unknown> = { ...data };
        for (const col of columns) {
          if (col.type === "jsonb" && prepared[col.name] !== undefined) {
            prepared[col.name] = JSON.stringify(prepared[col.name]);
          }
        }
        return prepared;
      };

      if (input.data.id) {
        // Update
        const { id, ...updateData } = input.data;
        return await context.cradle.database
          // biome-ignore lint/suspicious/noExplicitAny: Dynamic persistence table not in schema
          .updateTable(tableName as any)
          .set(prepareData(updateData))
          .where("id", "=", id)
          .returningAll()
          .executeTakeFirst();
      }
      // Insert
      return await context.cradle.database
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic persistence table not in schema
        .insertInto(tableName as any)
        .values(prepareData(input.data))
        .returningAll()
        .executeTakeFirst();
    }),

  // Legacy: Delete from any per-game table dynamically
  delete: protectedRouter
    .input(
      z.object({
        gameId: z.number(),
        table: z.string(),
        id: z.number(),
      }),
    )
    .handler(async ({ input, context }) => {
      // Verify ownership
      const game = await context.cradle.database
        .selectFrom("games")
        .where("id", "=", input.gameId)
        .where("ownerUserId", "=", context.user.id)
        .select(["persistenceTables"])
        .executeTakeFirst();

      if (!game?.persistenceTables) {
        throw new Error("Game has no persistence tables");
      }

      const tables = game.persistenceTables as Record<string, unknown>;
      const tableSchema = tables[input.table] as Record<string, unknown> | undefined;
      if (!tableSchema) {
        throw new Error(`Table ${input.table} not found`);
      }

      const tableName = tableSchema.tableName as string;

      await context.cradle.database
        // biome-ignore lint/suspicious/noExplicitAny: Dynamic persistence table not in schema
        .deleteFrom(tableName as any)
        .where("id", "=", input.id)
        .execute();

      return { success: true };
    }),
});
