import type { User as DBUser, KyselyDatabase } from "@fifth-door/db";
import { RPCHandler } from "@orpc/server/fetch";
import { asValue, createContainer, InjectionMode } from "awilix";
import { Hono } from "hono";
import { cors } from "hono/cors";
import Redis from "ioredis";
import type { Insertable } from "kysely";
import { test as base } from "vitest";
import type { User } from "./auth";
import { createAuth } from "./auth";
import { type APIContainer, container } from "./container";
import { toAuthUser } from "./lib/user";
import { router } from "./routers/index";
import { createTestDatabase } from "./test-database";

// Define Hono variables type
type Variables = {
  user?: User;
};

// Extend the test context with database, app, and test user factory
interface TestContext {
  db: KyselyDatabase;
  app: Hono<{ Variables: Variables }>;
  container: ReturnType<typeof createContainer<APIContainer>>;
  createTestUser: (overrides?: Partial<Insertable<DBUser>>) => Promise<User>;
  createTestGame: (
    overrides?: Partial<{
      slug: string;
      title: string;
      subtitle: string;
      rulebook: string;
      minPlayers: number;
      maxPlayers: number;
      ownerUserId: string;
    }>,
  ) => Promise<{
    id: number;
    slug: string;
    title: string;
    subtitle: string;
    rulebook: string;
    ownerUserId: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
}

async function getCurrentLegalVersions(db: KyselyDatabase) {
  const latest = (docType: string) =>
    db
      .selectFrom("legalDocumentVersions")
      .select("id")
      .where("docType", "=", docType)
      .orderBy("effectiveAt", "desc")
      .limit(1)
      .executeTakeFirst();

  const [tos, privacy] = await Promise.all([latest("tos"), latest("privacy")]);

  if (!tos || !privacy) {
    throw new Error("Missing legal document versions in test database");
  }

  return { tos: String(tos.id), privacy: String(privacy.id) };
}

// Create a test app with the given database
function createTestApp(db: KyselyDatabase) {
  // Create a test-specific Redis instance
  const redis = new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: 3,
  });

  // Create new container for test with same registration pattern as production
  // but with overridden database and redis
  const testContainer = createContainer<APIContainer>({
    injectionMode: InjectionMode.CLASSIC,
  });

  // Copy all registrations from production container but override database and redis
  const productionRegistrations = container.registrations;
  testContainer.register({
    ...productionRegistrations,
    database: asValue(db),
    redis: asValue(redis),
  });
  testContainer.register({
    auth: asValue(createAuth(db, testContainer.resolve("userRepository"))),
  });

  const app = new Hono<{ Variables: Variables }>();

  // CORS setup for testing
  app.use(
    "/*",
    cors({
      origin: ["http://localhost:5173"],
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      credentials: true,
    }),
  );

  // Get auth instance from container
  const auth = testContainer.resolve("auth");

  // Better Auth API routes
  app.all("/api/auth/*", async (c) => {
    return auth.handler(c.req.raw);
  });

  // Authentication middleware for all RPC routes - mock user for testing
  app.use("/rpc/*", async (c, next) => {
    const legalVersions = await getCurrentLegalVersions(db);

    // Create or get a test user in the database
    const existingUser = await db
      .selectFrom("user")
      .selectAll()
      .where("email", "=", "test@fifthdoor.com")
      .executeTakeFirst();

    let testUser = existingUser;
    if (!existingUser) {
      testUser = await db
        .insertInto("user")
        .values({
          id: "test-user-id",
          email: "test@fifthdoor.com",
          name: "Test User",
          emailVerified: true,
          tosAcceptedVersion: legalVersions.tos,
          privacyPolicyAcceptedVersion: legalVersions.privacy,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    }

    // For testing, always set the real test user from database
    const userRepository = testContainer.resolve("userRepository");
    c.set("user", await toAuthUser(testUser!, userRepository));
    return next();
  });

  // Mount oRPC routes
  const handler = new RPCHandler(router);

  app.use("/rpc/*", async (c, next) => {
    const { matched, response } = await handler.handle(c.req.raw, {
      prefix: "/rpc",
      context: {
        cradle: testContainer.cradle,
        user: c.get("user"),
        requestId: "test",
        clientIp: "127.0.0.1",
        rpcPath: c.req.path,
      },
    });

    if (matched) {
      return c.newResponse(response.body, response);
    }

    await next();
  });

  // Health check endpoint
  app.get("/health", (c) => c.json({ status: "ok" }));

  return { app, container: testContainer };
}

// Create a custom test function that sets up database and app for each test
export const integrationTest = base.extend<TestContext>({
  // This runs before each test and provides db, app, and container to the test
  db: async ({ task }, use) => {
    const testName = task.name.replace(/[^a-z0-9]/gi, "_");
    const { db, cleanup } = await createTestDatabase(testName);

    // Use the database in the test
    await use(db);

    // Cleanup after test
    await cleanup();
  },

  app: async ({ db }, use) => {
    const { app } = createTestApp(db);
    await use(app);
  },

  container: async ({ db }, use) => {
    const { container } = createTestApp(db);
    // Use the container in the test
    await use(container);
    // Cleanup container resources
    await container.resolve("redis").disconnect();
  },

  createTestUser: async ({ db, container }, use) => {
    let userCounter = 0;
    const userRepository = container.resolve("userRepository");

    const createTestUser = async (overrides: Partial<Insertable<DBUser>> = {}): Promise<User> => {
      userCounter++;
      const legalVersions = await getCurrentLegalVersions(db);
      const defaultUser: Insertable<DBUser> = {
        id: `test-user-${userCounter}`,
        email: `test${userCounter}@fifthdoor.com`,
        name: `Test User ${userCounter}`,
        emailVerified: true,
        username: `test-user-${userCounter}`,
        tosAcceptedVersion: legalVersions.tos,
        privacyPolicyAcceptedVersion: legalVersions.privacy,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const userData = { ...defaultUser, ...overrides };

      const dbUser = await db
        .insertInto("user")
        .values(userData)
        .returningAll()
        .onConflict((oc) => oc.column("email").doNothing())
        .executeTakeFirstOrThrow();

      return toAuthUser(dbUser, userRepository);
    };

    await use(createTestUser);
  },

  createTestGame: async ({ db, container }, use) => {
    let gameCounter = 0;

    const createTestGame = async (
      overrides: Partial<{
        slug: string;
        title: string;
        subtitle: string;
        rulebook: string;
        minPlayers: number;
        maxPlayers: number;
        ownerUserId: string;
      }> = {},
    ) => {
      gameCounter++;
      const gameRepository = container.resolve("gameRepository");

      const { minPlayers = 2, maxPlayers = 4, ...rest } = overrides;

      const gameData = {
        slug: `test-game-${gameCounter}`,
        title: `Test Game ${gameCounter}`,
        subtitle: `A test game ${gameCounter} for integration testing`,
        rulebook: `Test rulebook ${gameCounter}`,
        ownerUserId: "test-user-id",
        ...rest,
        manifest: { minPlayers, maxPlayers, name: rest.title || `Test Game ${gameCounter}` },
      };

      const game = await gameRepository.create(gameData);

      await db
        .insertInto("gameVersions")
        .values({
          gameId: game.id,
          engine: "loom",
        })
        .execute();

      return game;
    };

    await use(createTestGame);
  },
});

// Re-export other test utilities
export { afterEach, beforeAll, beforeEach, describe, expect } from "vitest";
