import { sendPendingSignupEmail } from "@fifth-door/email";
import { logger } from "@fifth-door/logger";
import {
  AUTH_RESPONSE_SCHEMA,
  BASIC_SUCCESS_SCHEMA,
  COMPLETE_PENDING_SIGNUP_SCHEMA,
  FORGOT_PASSWORD_SCHEMA,
  GET_PENDING_SIGNUP_SCHEMA,
  PENDING_SIGNUP_SCHEMA,
  RESET_PASSWORD_SCHEMA,
  SIGN_IN_SCHEMA,
  SIGN_UP_SCHEMA,
  START_PENDING_SIGNUP_SCHEMA,
} from "@fifth-door/schemas";
import { captureEvent, generateRandomUsername, Platform } from "@fifth-door/utils";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { toAuthUser } from "../lib/user";
import { createMatchWithLobby } from "../services/LoomMatchService";

const PENDING_SIGNUP_EXPIRY_MS = 1000 * 60 * 60 * 24;
const PENDING_SIGNUP_SUCCESS_MESSAGE = "If this email can be used, check your inbox for next steps";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export const authRouter = baseRouter.router({
  signUp: baseRouter
    .input(SIGN_UP_SCHEMA)
    .output(AUTH_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const currentUser = context.user;
      if (currentUser?.authProvider === "launch") {
        throw new Error("Launch users must complete a pending signup before signing up");
      }

      // Standard sign up for new users
      const result = await context.cradle.auth.api.signUpEmail({
        body: {
          name: input.name,
          email: input.email,
          password: input.password,
          source: input.source ?? undefined,
        },
      });

      // Duplicate-email sign-ups return a synthetic user id that won't exist in DB.
      // Only fire analytics when the update succeeds (real user).
      let user = result.user;
      const legalDocuments = await context.cradle.userRepository.getCurrentLegalDocuments();
      const dbUser = result.user?.id
        ? await context.cradle.userRepository.update(result.user.id, {
            username: input.username,
            tosAcceptedVersion: legalDocuments.tos.currentVersion,
            privacyPolicyAcceptedVersion: legalDocuments.privacy.currentVersion,
          })
        : undefined;

      if (dbUser) {
        user = await toAuthUser(dbUser, context.cradle.userRepository);
        captureEvent({
          distinctId: dbUser.id,
          event: "user_signed_up",
          platform: Platform.WEB,
          properties: {
            auth_method: "email",
            email_verified: dbUser.emailVerified,
            user_id: dbUser.id,
          },
        });
      }

      return {
        token: result.token || "",
        user,
      };
    }),

  startPendingSignup: protectedRouter
    .input(START_PENDING_SIGNUP_SCHEMA)
    .output(BASIC_SUCCESS_SCHEMA)
    .handler(async ({ input, context }) => {
      const user = context.user;
      if (user.authProvider !== "launch") {
        throw new Error("Only launch users can start a pending signup");
      }

      const email = normalizeEmail(input.email);
      const now = new Date();

      await context.cradle.pendingSignupRepository.deleteExpired(now);

      const existingUser = await context.cradle.database
        .selectFrom("user")
        .select("id")
        .where("email", "=", email)
        .executeTakeFirst();

      if (existingUser && existingUser.id !== user.id) {
        logger.info("Pending signup blocked: email already belongs to another user", {
          email,
          launchUserId: user.id,
        });
        return {
          success: true,
          message: PENDING_SIGNUP_SUCCESS_MESSAGE,
        };
      }

      const existingPendingSignup = await context.cradle.pendingSignupRepository.findActiveByEmail(
        email,
        now,
      );
      if (existingPendingSignup && existingPendingSignup.launchUserId !== user.id) {
        logger.info("Pending signup blocked: email already reserved by another pending signup", {
          email,
          launchUserId: user.id,
          existingLaunchUserId: existingPendingSignup.launchUserId,
        });
        return {
          success: true,
          message: PENDING_SIGNUP_SUCCESS_MESSAGE,
        };
      }

      await context.cradle.pendingSignupRepository.deleteByLaunchUserId(user.id);

      const token = crypto.randomUUID();
      const expiresAt = new Date(now.getTime() + PENDING_SIGNUP_EXPIRY_MS);

      await context.cradle.pendingSignupRepository.create({
        launchUserId: user.id,
        email,
        token,
        expiresAt,
      });

      await sendPendingSignupEmail(email, token);

      captureEvent({
        distinctId: user.id,
        event: "launch_pending_signup_started",
        platform: Platform.WEB,
        properties: {
          email,
          user_id: user.id,
        },
      });

      return {
        success: true,
        message: PENDING_SIGNUP_SUCCESS_MESSAGE,
      };
    }),

  getPendingSignup: baseRouter
    .input(GET_PENDING_SIGNUP_SCHEMA)
    .output(PENDING_SIGNUP_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      await context.cradle.pendingSignupRepository.deleteExpired();

      const pendingSignup = await context.cradle.pendingSignupRepository.findActiveByToken(
        input.token,
      );
      if (!pendingSignup) {
        return null;
      }

      return {
        email: pendingSignup.email,
      };
    }),

  completePendingSignup: baseRouter
    .input(COMPLETE_PENDING_SIGNUP_SCHEMA)
    .output(BASIC_SUCCESS_SCHEMA)
    .handler(async ({ input, context }) => {
      const now = new Date();
      await context.cradle.pendingSignupRepository.deleteExpired(now);

      const pendingSignup = await context.cradle.pendingSignupRepository.findActiveByToken(
        input.token,
        now,
      );

      if (!pendingSignup) {
        throw new Error("Invalid or expired sign-up link");
      }

      const existingUser = await context.cradle.database
        .selectFrom("user")
        .select("id")
        .where("email", "=", pendingSignup.email)
        .executeTakeFirst();

      if (existingUser && existingUser.id !== pendingSignup.launchUserId) {
        await context.cradle.pendingSignupRepository.deleteById(pendingSignup.id);
        throw new Error("An account with this email already exists");
      }

      const passwordHash = await bcrypt.hash(input.password, 10);

      const legalDocuments = await context.cradle.userRepository.getCurrentLegalDocuments();

      await context.cradle.database
        .updateTable("user")
        .set({
          authProvider: "fifthdoor",
          email: pendingSignup.email,
          emailVerified: true,
          isAnonymous: false,
          name: input.name,
          username: input.username,
          updatedAt: now,
          tosAcceptedVersion: legalDocuments.tos.currentVersion,
          privacyPolicyAcceptedVersion: legalDocuments.privacy.currentVersion,
          ...(input.source ? { source: input.source } : {}),
        })
        .where("id", "=", pendingSignup.launchUserId)
        .execute();

      const existingAccount = await context.cradle.database
        .selectFrom("account")
        .select("id")
        .where("userId", "=", pendingSignup.launchUserId)
        .where("providerId", "=", "credential")
        .executeTakeFirst();

      if (!existingAccount) {
        await context.cradle.database
          .insertInto("account")
          .values({
            id: crypto.randomUUID(),
            userId: pendingSignup.launchUserId,
            accountId: pendingSignup.launchUserId,
            providerId: "credential",
            password: passwordHash,
            createdAt: now,
            updatedAt: now,
          })
          .execute();
      } else {
        await context.cradle.database
          .updateTable("account")
          .set({
            password: passwordHash,
            updatedAt: now,
          })
          .where("id", "=", existingAccount.id)
          .execute();
      }

      await context.cradle.pendingSignupRepository.deleteById(pendingSignup.id);

      captureEvent({
        distinctId: pendingSignup.launchUserId,
        event: "launch_user_upgraded",
        platform: Platform.WEB,
        properties: {
          auth_method: "email",
          user_id: pendingSignup.launchUserId,
        },
      });

      return {
        success: true,
        message: "Account created successfully",
      };
    }),

  signIn: baseRouter
    .input(SIGN_IN_SCHEMA)
    .output(AUTH_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const result = await context.cradle.auth.api.signInEmail({
        body: {
          email: input.email,
          password: input.password,
        },
      });

      // Fetch complete user with custom fields from database, fallback to Better Auth user
      const dbUser = result.user?.id
        ? await context.cradle.userRepository.findById(result.user.id)
        : undefined;
      const user = dbUser ? await toAuthUser(dbUser, context.cradle.userRepository) : result.user;

      if (user?.id) {
        captureEvent({
          distinctId: user.id,
          event: "user_signed_in",
          platform: Platform.WEB,
          properties: {
            auth_method: "email",
            user_id: user.id,
          },
        });
      }

      return {
        token: result.token || "",
        user,
      };
    }),

  signOut: baseRouter
    .input(z.object({ token: z.string() }))
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const headers = new Headers();
      headers.set("Authorization", `Bearer ${input.token}`);

      await context.cradle.auth.api.signOut({
        headers,
      });
      return { success: true };
    }),

  verifyEmail: baseRouter
    .input(z.object({ token: z.string() }))
    .output(z.object({ success: z.boolean(), message: z.string().optional() }))
    .handler(async ({ input, context }) => {
      try {
        logger.info("Email verification started", {
          token: `${input.token.substring(0, 10)}...`,
        });

        // Decode JWT to get user email (Better Auth uses JWT, not DB-stored tokens)
        let userId: string | undefined;
        try {
          const tokenPayload = JSON.parse(
            Buffer.from(input.token.split(".")[1], "base64").toString(),
          );

          if (tokenPayload.email) {
            const user = await context.cradle.database
              .selectFrom("user")
              .select(["id"])
              .where("email", "=", tokenPayload.email)
              .executeTakeFirst();

            userId = user?.id;
          }
        } catch (decodeError) {
          logger.error("Failed to decode JWT token", { error: decodeError });
        }

        // Call Better Auth to verify email
        await context.cradle.auth.api.verifyEmail({
          query: {
            token: input.token,
          },
        });

        // Fire PostHog event
        if (userId) {
          captureEvent({
            distinctId: userId,
            event: "user_email_verified",
            platform: Platform.WEB,
            properties: {
              user_id: userId,
            },
          });
        }

        return { success: true };
      } catch (error) {
        logger.error("Email verification error", { error });
        return { success: false, message: "Verification failed" };
      }
    }),

  resendVerificationEmail: baseRouter
    .input(z.object({ email: z.string().email() }))
    .output(z.object({ success: z.boolean(), message: z.string() }))
    .handler(async ({ input, context }) => {
      try {
        // Check if user exists
        const user = await context.cradle.database
          .selectFrom("user")
          .select(["id", "email", "emailVerified"])
          .where("email", "=", input.email)
          .executeTakeFirst();

        if (!user) {
          return { success: false, message: "User not found" };
        }

        if (user.emailVerified) {
          return { success: false, message: "Email is already verified" };
        }

        // Use Better Auth's API to send verification email
        await context.cradle.auth.api.sendVerificationEmail({
          body: {
            email: input.email,
          },
        });

        return { success: true, message: "Verification email sent" };
      } catch (error) {
        console.error("Resend verification error:", error);
        return { success: false, message: "Failed to send verification email" };
      }
    }),

  requestPasswordReset: baseRouter
    .input(FORGOT_PASSWORD_SCHEMA)
    .output(z.object({ success: z.boolean(), message: z.string() }))
    .handler(async ({ input, context }) => {
      try {
        // Use Better Auth's built-in request password reset
        const auth = context.cradle.auth;
        await auth.api.requestPasswordReset({
          body: {
            email: input.email,
            redirectTo: `${process.env.FRONTEND_URL || "http://localhost:5173"}/reset-password`,
          },
        });

        return {
          success: true,
          message: "If an account with that email exists, you will receive a password reset link.",
        };
      } catch (error) {
        console.error("Password reset request error:", error);
        // Better Auth handles the case where user doesn't exist gracefully
        return {
          success: true,
          message: "If an account with that email exists, you will receive a password reset link.",
        };
      }
    }),

  resetPassword: baseRouter
    .input(RESET_PASSWORD_SCHEMA)
    .output(z.object({ success: z.boolean(), message: z.string() }))
    .handler(async ({ input, context }) => {
      try {
        // Use Better Auth's built-in reset password API
        const auth = context.cradle.auth;
        await auth.api.resetPassword({
          body: {
            newPassword: input.password,
            token: input.token,
          },
        });

        return { success: true, message: "Password has been reset successfully" };
      } catch (error) {
        console.error("Password reset error:", error);
        return { success: false, message: "Failed to reset password" };
      }
    }),

  // Convert anonymous user to launch user (gives them a username)
  ensureLaunchUser: protectedRouter
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ context }) => {
      const user = context.user;

      // Convert anonymous users to launch users
      // Only update if user is anonymous and not already a launch user
      if (user.isAnonymous && user.authProvider !== "launch") {
        const username = generateRandomUsername();
        const email = `launch_${username}@external.fifthdoor.com`;

        // Update user with launch provider, username, and email
        await context.cradle.database
          .updateTable("user")
          .set({
            authProvider: "launch",
            isAnonymous: false,
            username,
            email,
            emailVerified: false,
            updatedAt: new Date(),
          })
          .where("id", "=", user.id)
          .execute();

        logger.info("Updated anonymous user to launch user", {
          userId: user.id,
          username,
        });
      }

      return { success: true };
    }),

  // Launch flow: find/create match for the daily game
  // Note: User conversion to launch user is handled by ensureLaunchUser (called by AuthGuard)
  launch: protectedRouter
    .input(z.object({}))
    .output(z.object({ matchId: z.number() }))
    .handler(async ({ context }) => {
      const LAUNCH_GAME_SLUG = "survey-says-daily";

      const user = context.user;

      // Find or create match for this user and game
      const gameRepository = context.cradle.gameRepository;
      const matchRepository = context.cradle.matchRepository;

      // Resolve game ID from slug
      const game = await gameRepository.findBySlug(LAUNCH_GAME_SLUG);
      if (!game) {
        throw new Error(`Game not found: ${LAUNCH_GAME_SLUG}`);
      }

      // Try to find existing active match
      const existingMatch = await matchRepository.findPlayableMatchByUserIdAndGameId(
        user.id,
        game.id,
      );

      if (existingMatch) {
        return { matchId: existingMatch.matchId };
      }

      const result = await createMatchWithLobby(
        {
          gameVersionRepository: context.cradle.gameVersionRepository,
          lobbyRepository: context.cradle.lobbyRepository,
          lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
          matchRepository: context.cradle.matchRepository,
          assetRepository: context.cradle.assetRepository,
          simulator: context.cradle.simulator,
          s3Service: context.cradle.s3Service,
          redis: context.cradle.redis,
          botTrigger: context.cradle.botTrigger,
          matchEventBroadcaster: context.cradle.matchEventBroadcaster,
        },
        {
          game,
          versionSource: "published",
          userId: user.id,
          username: user.username || generateRandomUsername(),
          playerCount: game.manifest.minPlayers,
        },
      );

      captureEvent({
        distinctId: user.id,
        event: "launch_match_created",
        platform: Platform.WEB,
        properties: {
          user_id: user.id,
          match_id: result.matchId,
          game_slug: LAUNCH_GAME_SLUG,
        },
      });

      return { matchId: result.matchId };
    }),
});
