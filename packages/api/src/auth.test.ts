import { call } from "@orpc/server";
import { describe, expect } from "vitest";
import { router } from "./routers/index";
import { integrationTest } from "./test-utils";

describe("Auth API - Sign Up", () => {
  integrationTest(
    "should successfully create new user with valid credentials",
    async ({ db, container }) => {
      const result = await call(
        router.auth.signUp,
        {
          name: "New User",
          email: "newuser@example.com",
          password: "password123",
          username: "new-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.user).toBeDefined();
      expect(result.user.email).toBe("newuser@example.com");
      expect(result.user.name).toBe("New User");
      // No session token until email is verified
      expect(result.token).toBe("");
      expect(result.user.emailVerified).toBe(false); // Email verification required

      // Verify user in database
      const user = await db
        .selectFrom("user")
        .selectAll()
        .where("email", "=", "newuser@example.com")
        .executeTakeFirst();
      expect(user).toBeDefined();
    },
  );

  integrationTest(
    "should not create a second user when email already exists (generic success for anti-enumeration)",
    async ({ db, container, createTestUser }) => {
      const existing = await createTestUser({ email: "existing@example.com" });

      const result = await call(
        router.auth.signUp,
        {
          name: "Another User",
          email: "existing@example.com",
          password: "password123",
          username: "another-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.token).toBe("");
      const rows = await db
        .selectFrom("user")
        .selectAll()
        .where("email", "=", "existing@example.com")
        .execute();
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe(existing.id);
      expect(rows[0].name).toBe(existing.name);
      expect(result.user.email).toBe("existing@example.com");
      expect(result.user.id).not.toBe(existing.id);
    },
  );

  integrationTest("should reject password shorter than 8 characters", async ({ container }) => {
    await expect(
      call(
        router.auth.signUp,
        {
          name: "Test User",
          email: "test@example.com",
          password: "short",
          username: "test-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest("should reject invalid email format", async ({ container }) => {
    await expect(
      call(
        router.auth.signUp,
        {
          name: "Test User",
          email: "not-an-email",
          password: "password123",
          username: "test-user-2",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest("should reject empty name", async ({ container }) => {
    await expect(
      call(
        router.auth.signUp,
        {
          name: "",
          email: "test@example.com",
          password: "password123",
          username: "test-user-3",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest(
    "should allow any email domain after restriction removal",
    async ({ container }) => {
      const result = await call(
        router.auth.signUp,
        {
          name: "External User",
          email: "user@gmail.com",
          password: "password123",
          username: "external-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.user.email).toBe("user@gmail.com");
    },
  );
});

describe("Auth API - Pending Signups", () => {
  integrationTest(
    "launch users start a pending signup without claiming the email yet",
    async ({ db, container, createTestUser }) => {
      const launchUser = await createTestUser({
        authProvider: "launch",
        email: "launch_user@external.fifthdoor.com",
        emailVerified: false,
        isAnonymous: false,
      });

      const result = await call(
        router.auth.startPendingSignup,
        {
          email: "claimed@example.com",
        },
        {
          context: {
            cradle: container.cradle,
            requestId: "test",
            clientIp: "127.0.0.1",
            user: launchUser,
          },
        },
      );

      expect(result.success).toBe(true);

      const updatedUser = await db
        .selectFrom("user")
        .select(["email", "authProvider"])
        .where("id", "=", launchUser.id)
        .executeTakeFirstOrThrow();
      expect(updatedUser.email).toBe("launch_user@external.fifthdoor.com");
      expect(updatedUser.authProvider).toBe("launch");

      const pendingSignup = await db
        .selectFrom("pendingSignups")
        .selectAll()
        .where("launchUserId", "=", launchUser.id)
        .executeTakeFirst();
      expect(pendingSignup?.email).toBe("claimed@example.com");

      const credentialAccount = await db
        .selectFrom("account")
        .select("id")
        .where("userId", "=", launchUser.id)
        .where("providerId", "=", "credential")
        .executeTakeFirst();
      expect(credentialAccount).toBeUndefined();
    },
  );

  integrationTest(
    "starting a pending signup does not reveal existing account emails",
    async ({ db, container, createTestUser }) => {
      await createTestUser({ email: "existing@example.com" });
      const launchUser = await createTestUser({
        authProvider: "launch",
        email: "launch_user_2@external.fifthdoor.com",
        emailVerified: false,
        isAnonymous: false,
      });

      const result = await call(
        router.auth.startPendingSignup,
        {
          email: "existing@example.com",
        },
        {
          context: {
            cradle: container.cradle,
            requestId: "test",
            clientIp: "127.0.0.1",
            user: launchUser,
          },
        },
      );

      expect(result).toEqual({
        success: true,
        message: "If this email can be used, check your inbox for next steps",
      });

      const pendingSignup = await db
        .selectFrom("pendingSignups")
        .select("id")
        .where("launchUserId", "=", launchUser.id)
        .executeTakeFirst();
      expect(pendingSignup).toBeUndefined();
    },
  );

  integrationTest(
    "completing a pending signup finalizes the existing launch user",
    async ({ db, container, createTestUser }) => {
      const launchUser = await createTestUser({
        authProvider: "launch",
        email: "launch_user_3@external.fifthdoor.com",
        emailVerified: false,
        isAnonymous: false,
      });

      await call(
        router.auth.startPendingSignup,
        {
          email: "finish@example.com",
        },
        {
          context: {
            cradle: container.cradle,
            requestId: "test",
            clientIp: "127.0.0.1",
            user: launchUser,
          },
        },
      );

      const pendingSignup = await db
        .selectFrom("pendingSignups")
        .selectAll()
        .where("launchUserId", "=", launchUser.id)
        .executeTakeFirstOrThrow();

      const preview = await call(
        router.auth.getPendingSignup,
        { token: pendingSignup.token },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );
      expect(preview?.email).toBe("finish@example.com");

      const result = await call(
        router.auth.completePendingSignup,
        {
          token: pendingSignup.token,
          name: "Finished User",
          password: "password123",
          username: "finished-user",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.success).toBe(true);

      const updatedUser = await db
        .selectFrom("user")
        .select(["email", "emailVerified", "authProvider", "username", "name"])
        .where("id", "=", launchUser.id)
        .executeTakeFirstOrThrow();
      expect(updatedUser.email).toBe("finish@example.com");
      expect(updatedUser.emailVerified).toBe(true);
      expect(updatedUser.authProvider).toBe("fifthdoor");
      expect(updatedUser.username).toBe("finished-user");
      expect(updatedUser.name).toBe("Finished User");

      const pendingSignupAfterCompletion = await db
        .selectFrom("pendingSignups")
        .select("id")
        .where("launchUserId", "=", launchUser.id)
        .executeTakeFirst();
      expect(pendingSignupAfterCompletion).toBeUndefined();

      const credentialAccount = await db
        .selectFrom("account")
        .select(["id", "password"])
        .where("userId", "=", launchUser.id)
        .where("providerId", "=", "credential")
        .executeTakeFirst();
      expect(credentialAccount?.password).toBeTruthy();

      const signInResult = await call(
        router.auth.signIn,
        {
          email: "finish@example.com",
          password: "password123",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );
      expect(signInResult.user.email).toBe("finish@example.com");
      expect(signInResult.token).toBeTruthy();
    },
  );

  integrationTest(
    "expired pending signup tokens are rejected",
    async ({ db, container, createTestUser }) => {
      const launchUser = await createTestUser({
        authProvider: "launch",
        email: "launch_user_4@external.fifthdoor.com",
        emailVerified: false,
        isAnonymous: false,
      });

      await db
        .insertInto("pendingSignups")
        .values({
          launchUserId: launchUser.id,
          email: "expired@example.com",
          token: "expired-token",
          expiresAt: new Date(Date.now() - 1000),
        })
        .execute();

      const preview = await call(
        router.auth.getPendingSignup,
        { token: "expired-token" },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );
      expect(preview).toBeNull();

      await expect(
        call(
          router.auth.completePendingSignup,
          {
            token: "expired-token",
            name: "Expired User",
            password: "password123",
            username: "expired-user",
          },
          { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
        ),
      ).rejects.toThrow("Invalid or expired sign-up link");
    },
  );
});

describe("Auth API - Sign In", () => {
  integrationTest(
    "should successfully sign in with correct credentials",
    async ({ container, db }) => {
      // Sign up first to create a user with hashed password
      await call(
        router.auth.signUp,
        {
          name: "Test User",
          email: "signin@example.com",
          password: "password123",
          username: "signin-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      // Mark email as verified (simulate email verification)
      await db
        .updateTable("user")
        .set({ emailVerified: true })
        .where("email", "=", "signin@example.com")
        .execute();

      // Now sign in with same credentials
      const result = await call(
        router.auth.signIn,
        {
          email: "signin@example.com",
          password: "password123",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.user).toBeDefined();
      expect(result.user.email).toBe("signin@example.com");
      expect(result.token).toBeTruthy();
    },
  );

  integrationTest("should reject incorrect password", async ({ container }) => {
    await call(
      router.auth.signUp,
      {
        name: "Test User",
        email: "signin2@example.com",
        password: "password123",
        username: "signin-user-2",
      },
      { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
    );

    await expect(
      call(
        router.auth.signIn,
        {
          email: "signin2@example.com",
          password: "wrongpassword",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest("should reject non-existent email", async ({ container }) => {
    await expect(
      call(
        router.auth.signIn,
        {
          email: "doesnotexist@example.com",
          password: "password123",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest(
    "Better Auth get-session includes needsLegalAcceptance when accepted versions are stale",
    async ({ app, container, db }) => {
      await call(
        router.auth.signUp,
        {
          name: "Needs Legal User",
          email: "needs-legal@example.com",
          password: "password123",
          username: "needs-legal-user",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      await db
        .updateTable("user")
        .set({
          emailVerified: true,
          tosAcceptedVersion: "stale-tos-version",
          privacyPolicyAcceptedVersion: "stale-privacy-version",
        })
        .where("email", "=", "needs-legal@example.com")
        .execute();

      const signInResult = await container.cradle.auth.api.signInEmail({
        returnHeaders: true,
        body: {
          email: "needs-legal@example.com",
          password: "password123",
        },
      });

      const cookieHeader = signInResult.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");

      const response = await app.request("/api/auth/get-session", {
        headers: {
          cookie: cookieHeader,
        },
      });

      expect(response.status).toBe(200);
      const session = await response.json();
      expect(session?.user?.needsLegalAcceptance).toBe(true);
    },
  );

  integrationTest(
    "Better Auth get-session includes needsLegalAcceptance false when accepted versions are current",
    async ({ app, container, db }) => {
      await call(
        router.auth.signUp,
        {
          name: "Current Legal User",
          email: "current-legal@example.com",
          password: "password123",
          username: "current-legal-user",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      await db
        .updateTable("user")
        .set({ emailVerified: true })
        .where("email", "=", "current-legal@example.com")
        .execute();

      // Make the dependency on signUp setting current legal versions explicit:
      // if signUp ever stops doing this, this test (and the assertion below)
      // will fail loudly instead of silently returning needsLegalAcceptance=true.
      const currentLegalDocuments =
        await container.cradle.userRepository.getCurrentLegalDocuments();
      const persistedUser = await db
        .selectFrom("user")
        .select(["tosAcceptedVersion", "privacyPolicyAcceptedVersion"])
        .where("email", "=", "current-legal@example.com")
        .executeTakeFirstOrThrow();
      expect(persistedUser.tosAcceptedVersion).toBe(currentLegalDocuments.tos.currentVersion);
      expect(persistedUser.privacyPolicyAcceptedVersion).toBe(
        currentLegalDocuments.privacy.currentVersion,
      );

      const signInResult = await container.cradle.auth.api.signInEmail({
        returnHeaders: true,
        body: {
          email: "current-legal@example.com",
          password: "password123",
        },
      });

      const cookieHeader = signInResult.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");

      const response = await app.request("/api/auth/get-session", {
        headers: {
          cookie: cookieHeader,
        },
      });

      expect(response.status).toBe(200);
      const session = await response.json();
      expect(session?.user?.needsLegalAcceptance).toBe(false);
    },
  );

  integrationTest(
    "Better Auth get-session reports needsLegalAcceptance false for anonymous (launch) users",
    async ({ app, container }) => {
      const signInResult = await container.cradle.auth.api.signInAnonymous({
        returnHeaders: true,
      });

      const cookieHeader = signInResult?.headers
        ?.getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");

      expect(cookieHeader).toBeTruthy();

      const response = await app.request("/api/auth/get-session", {
        headers: {
          cookie: cookieHeader!,
        },
      });

      expect(response.status).toBe(200);
      const session = await response.json();
      // Launch / anonymous users never need to accept legal documents -
      // userNeedsLegalAcceptance short-circuits to false for them.
      expect(session?.user?.authProvider).toBe("launch");
      expect(session?.user?.needsLegalAcceptance).toBe(false);
    },
  );
});
