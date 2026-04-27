import { call } from "@orpc/server";
import { describe, expect } from "vitest";
import { router } from "./routers/index";
import { integrationTest } from "./test-utils";

describe("Auth API - Password Reset", () => {
  integrationTest(
    "should successfully request password reset for existing user",
    async ({ container, db }) => {
      // Create and verify a user with password
      await call(
        router.auth.signUp,
        {
          name: "Reset User",
          email: "reset@example.com",
          password: "password123",
          username: "reset-user-1",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      // Mark email as verified
      await db
        .updateTable("user")
        .set({ emailVerified: true })
        .where("email", "=", "reset@example.com")
        .execute();

      const result = await call(
        router.auth.requestPasswordReset,
        { email: "reset@example.com" },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(result.success).toBe(true);
      expect(result.message).toContain("password reset link");
    },
  );

  integrationTest(
    "should return success even for non-existent email (security)",
    async ({ container }) => {
      const result = await call(
        router.auth.requestPasswordReset,
        { email: "nonexistent@example.com" },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      );

      // Should return success to prevent email enumeration
      expect(result.success).toBe(true);
      expect(result.message).toContain("password reset link");
    },
  );

  // Note: Full end-to-end password reset test requires email integration
  // This test verifies the API structure is correct

  integrationTest("should reject password reset with invalid token", async ({ container }) => {
    const result = await call(
      router.auth.resetPassword,
      {
        token: "invalid-token-12345",
        password: "newpassword123",
      },
      { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
    );

    // Better Auth returns a failure response instead of throwing
    expect(result.success).toBe(false);
    expect(result.message).toBeTruthy();
  });

  // Validation tests

  integrationTest("should reject password shorter than 8 characters", async ({ container }) => {
    await expect(
      call(
        router.auth.resetPassword,
        {
          token: "some-token",
          password: "short",
        },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest("should reject empty email for password reset", async ({ container }) => {
    await expect(
      call(
        router.auth.requestPasswordReset,
        { email: "" },
        { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
      ),
    ).rejects.toThrow();
  });

  integrationTest(
    "should reject invalid email format for password reset",
    async ({ container }) => {
      await expect(
        call(
          router.auth.requestPasswordReset,
          { email: "not-an-email" },
          { context: { cradle: container.cradle, requestId: "test", clientIp: "127.0.0.1" } },
        ),
      ).rejects.toThrow();
    },
  );
});
