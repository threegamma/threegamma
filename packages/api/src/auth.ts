import type { KyselyDatabase, UserRepository } from "@fifth-door/db";
import { isEmailEnabled, sendResetPasswordEmail, sendVerificationEmail } from "@fifth-door/email";
import { userNeedsLegalAcceptance } from "@fifth-door/schemas";
import { generateRandomUsername } from "@fifth-door/utils";
import bcrypt from "bcryptjs";
import type { BetterAuthOptions } from "better-auth";
import { betterAuth } from "better-auth";
import { getOAuthState } from "better-auth/api";
import { anonymous, customSession } from "better-auth/plugins";

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) {
  throw new Error("BETTER_AUTH_SECRET environment variable is required");
}

export function createAuth(db: KyselyDatabase, userRepository: UserRepository) {
  // SECURE_COOKIES: Set cookies for HTTPS (SameSite=None, Secure=true) without running HTTPS server
  // USE_HTTPS: Run actual HTTPS server (also enables secure cookies)
  const secureCookies = process.env.SECURE_COOKIES === "true" || process.env.USE_HTTPS === "true";
  const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:4444";

  const options = {
    database: {
      db,
      type: "postgres",
    },
    secret,
    baseURL,
    appName: "Fifth Door",
    trustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",").map((origin) =>
      origin.trim(),
    ),
    advanced: {
      defaultCookieAttributes: {
        sameSite: secureCookies ? "none" : "lax",
        secure: secureCookies,
        httpOnly: true,
      },
      useSecureCookies: secureCookies,
    },
    user: {
      additionalFields: {
        admin: {
          type: "boolean" as const,
          defaultValue: false,
          required: false,
        },
        authProvider: {
          type: "string" as const,
          required: true,
          defaultValue: "fifthdoor",
        },
        username: {
          type: "string" as const,
          required: false,
          defaultValue: "",
        },
        avatarUrl: {
          type: "string" as const,
          required: false,
        },
        source: {
          type: "string" as const,
          required: false,
        },
        sessionTokenLimit: {
          type: "number" as const,
          required: false,
        },
        userTokenLimit: {
          type: "number" as const,
          required: false,
        },
        tosAcceptedVersion: {
          type: "string" as const,
          required: false,
        },
        privacyPolicyAcceptedVersion: {
          type: "string" as const,
          required: false,
        },
      },
    },
    account: {
      accountLinking: {
        enabled: false,
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 1 day
    },
    // Social providers
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID as string,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      },
    },

    // Email and password authentication
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      disableSignUp: false,
      // Use bcrypt for password hashing (compatible with manual account creation)
      password: {
        hash: async (password: string) => {
          return await bcrypt.hash(password, 10);
        },
        verify: async ({ hash, password }: { hash: string; password: string }) => {
          return await bcrypt.compare(password, hash);
        },
      },
      sendResetPassword: isEmailEnabled()
        ? async ({ user, token }) => {
            await sendResetPasswordEmail(user.email, token);
          }
        : undefined,
    },

    emailVerification: isEmailEnabled()
      ? {
          sendOnSignUp: true,
          autoSignInAfterVerification: true,
          sendVerificationEmail: async ({ user, token }) => {
            await sendVerificationEmail(user.email, token);
          },
        }
      : undefined,

    plugins: [
      anonymous({
        emailDomainName: "external.fifthdoor.com",
      }),
    ],

    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            // Convert anonymous users to launch users immediately
            // This eliminates the need for a separate ensureLaunchUser API call
            if (user.isAnonymous) {
              const username = generateRandomUsername();
              await db
                .updateTable("user")
                .set({
                  authProvider: "launch",
                  isAnonymous: false,
                  username,
                  email: `launch_${username}@external.fifthdoor.com`,
                  updatedAt: new Date(),
                })
                .where("id", "=", user.id)
                .execute();
              return;
            }

            const authProvider =
              typeof user.authProvider === "string" ? user.authProvider : "fifthdoor";
            const updates: { username?: string; source?: string } = {};

            // Generate username if not set (empty string or null/undefined)
            // This handles users signing in with Google OAuth who don't get a username
            if (!user.username || user.username === "") {
              let username: string | undefined;
              let attempts = 0;
              let isAvailable = false;

              while (!isAvailable && attempts < 10) {
                username = generateRandomUsername();
                // Check if username is available
                const existingUser = await db
                  .selectFrom("user")
                  .select("id")
                  .where("username", "=", username)
                  .where("authProvider", "=", authProvider)
                  .executeTakeFirst();

                isAvailable = !existingUser;
                attempts++;
              }

              if (isAvailable && username) {
                updates.username = username;
              }
            }

            const oauthState = await getOAuthState();
            if (oauthState?.source) {
              updates.source = oauthState.source;
            }

            if (Object.keys(updates).length > 0) {
              await db
                .updateTable("user")
                .set({ ...updates, updatedAt: new Date() })
                .where("id", "=", user.id)
                .execute();
            }
          },
        },
      },
      account: {
        create: {
          after: async (account) => {
            // Auto-promote to admin if user has @fifthdoor.com email and signed up with Google
            if (account.providerId === "google") {
              const user = await db
                .selectFrom("user")
                .select(["id", "email", "admin"])
                .where("id", "=", account.userId)
                .executeTakeFirst();

              if (
                user &&
                !user.admin &&
                user.email &&
                typeof user.email === "string" &&
                user.email.endsWith("@fifthdoor.com")
              ) {
                await db
                  .updateTable("user")
                  .set({
                    admin: true,
                    updatedAt: new Date(),
                  })
                  .where("id", "=", user.id)
                  .execute();
              }
            }
          },
        },
      },
    },

    telemetry: { enabled: false },
  } satisfies BetterAuthOptions;

  return betterAuth({
    ...options,
    plugins: [
      ...(options.plugins ?? []),
      customSession(async ({ user, session }) => {
        const legalDocuments = await userRepository.getCurrentLegalDocuments();

        return {
          session,
          user: {
            ...user,
            needsLegalAcceptance: userNeedsLegalAcceptance(user, legalDocuments),
          },
        };
      }, options),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

export type Session = Auth["$Infer"]["Session"]["session"];
export type User = Auth["$Infer"]["Session"]["user"];
