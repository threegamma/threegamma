import type { User as DbUser, UserRepository } from "@fifth-door/db";
import {
  CHECK_USERNAME_AVAILABILITY_SCHEMA,
  LEGAL_DOCUMENT_CONTENT_SCHEMA,
  LEGAL_DOCUMENT_TYPE_SCHEMA,
  LEGAL_DOCUMENTS_SCHEMA,
  UPDATE_USERNAME_SCHEMA,
  USER_SCHEMA,
  type User,
} from "@fifth-door/schemas";
import { generateRandomUsername, type S3Service } from "@fifth-door/utils";
import { ORPCError } from "@orpc/server";
import type { Selectable } from "kysely";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { throwUserFacingError } from "../errors";
import { toAuthUser } from "../lib/user";

async function withSignedAvatarUrl(
  dbUser: Selectable<DbUser>,
  s3Service: S3Service,
  userRepository: UserRepository,
): Promise<User> {
  const user = await toAuthUser(dbUser, userRepository);
  const signedUrl = await s3Service.signUrlIfS3(user.avatarUrl ?? null);
  return { ...user, avatarUrl: signedUrl };
}

export const userRouter = baseRouter.router({
  // Public endpoints (no auth required)
  getLegalDocuments: baseRouter.output(LEGAL_DOCUMENTS_SCHEMA).handler(async ({ context }) => {
    return await context.cradle.userRepository.getCurrentLegalDocuments();
  }),

  getLegalDocumentContent: baseRouter
    .input(z.object({ docType: LEGAL_DOCUMENT_TYPE_SCHEMA }))
    .output(LEGAL_DOCUMENT_CONTENT_SCHEMA)
    .handler(async ({ input, context }) => {
      const content = await context.cradle.userRepository.getLegalDocumentContent(input.docType);
      if (!content) {
        throw new ORPCError("NOT_FOUND", { message: `Legal document not found: ${input.docType}` });
      }
      return content;
    }),

  generateRandomUsername: baseRouter
    .output(z.object({ username: z.string() }))
    .handler(async ({ context }) => {
      let username: string;
      let attempts = 0;
      let isAvailable = false;

      while (!isAvailable && attempts < 10) {
        username = generateRandomUsername();
        isAvailable = await context.cradle.userRepository.isUsernameAvailable(username);
        attempts++;
      }

      if (!isAvailable) {
        throw new Error("Failed to generate available username after 10 attempts");
      }

      return { username: username! };
    }),

  checkUsernameAvailability: baseRouter
    .input(CHECK_USERNAME_AVAILABILITY_SCHEMA)
    .output(z.object({ available: z.boolean() }))
    .handler(async ({ input, context }) => {
      const available = await context.cradle.userRepository.isUsernameAvailable(input.username);

      return { available };
    }),

  // Protected endpoints (auth required)
  getProfile: protectedRouter.output(USER_SCHEMA).handler(async ({ context }) => {
    const user = await context.cradle.userRepository.findById(context.user.id);

    if (!user) {
      throw new Error("User not found");
    }

    return withSignedAvatarUrl(user, context.cradle.s3Service, context.cradle.userRepository);
  }),

  acceptLegalDocuments: protectedRouter
    .input(
      z.object({
        tosVersion: z.string().min(1),
        privacyVersion: z.string().min(1),
      }),
    )
    .output(USER_SCHEMA)
    .handler(async ({ input, context }) => {
      const userId = context.user.id;
      const updatedUser = await context.cradle.userRepository.updateLegalAcceptance(userId, {
        tosAcceptedVersion: input.tosVersion,
        privacyPolicyAcceptedVersion: input.privacyVersion,
      });

      if (!updatedUser) {
        throw new Error("User not found after update");
      }

      return withSignedAvatarUrl(
        updatedUser,
        context.cradle.s3Service,
        context.cradle.userRepository,
      );
    }),

  updateUsername: protectedRouter
    .input(UPDATE_USERNAME_SCHEMA)
    .output(USER_SCHEMA)
    .handler(async ({ input, context }) => {
      const userId = context.user.id;

      // Check if username is available
      const isAvailable = await context.cradle.userRepository.isUsernameAvailable(input.username);

      if (!isAvailable) {
        throwUserFacingError("USERNAME_TAKEN");
      }

      const updatedUser = await context.cradle.userRepository.updateUsername(
        userId,
        input.username,
      );

      if (!updatedUser) {
        throw new Error("User not found after update");
      }

      return withSignedAvatarUrl(
        updatedUser,
        context.cradle.s3Service,
        context.cradle.userRepository,
      );
    }),

  generateAvatar: protectedRouter
    .input(z.object({ customDescription: z.string().optional(), artStyle: z.string() }))
    .output(z.object({ b64_json: z.string() }))
    .handler(async ({ input, context }) => {
      const user = await context.cradle.userRepository.findById(context.user.id);

      if (!user) {
        throw new Error("User not found");
      }

      // Generate avatar using the user's username and optional custom description/art style
      const result = await context.cradle.avatarGenerationService.generateAvatar({
        username: user.username || "user",
        customDescription: input.customDescription,
        artStyle: input.artStyle,
      });

      return result;
    }),

  ensureUsername: protectedRouter.output(USER_SCHEMA).handler(async ({ context }) => {
    const userId = context.user.id;
    const user = await context.cradle.userRepository.findById(userId);

    if (!user) {
      throw new Error("User not found");
    }

    // If user already has a username, return as is
    if (user.username && user.username !== "") {
      return withSignedAvatarUrl(user, context.cradle.s3Service, context.cradle.userRepository);
    }

    // Generate a random username
    let username: string;
    let attempts = 0;
    let isAvailable = false;

    while (!isAvailable && attempts < 10) {
      username = generateRandomUsername();
      isAvailable = await context.cradle.userRepository.isUsernameAvailable(username!);
      attempts++;
    }

    if (!isAvailable) {
      throw new Error("Failed to generate available username after 10 attempts");
    }

    // Update user with generated username
    const updatedUser = await context.cradle.userRepository.updateUsername(userId, username!);

    if (!updatedUser) {
      throw new Error("User not found after update");
    }

    return withSignedAvatarUrl(
      updatedUser,
      context.cradle.s3Service,
      context.cradle.userRepository,
    );
  }),

  generateAvatarUploadUrl: protectedRouter
    .input(z.object({ contentType: z.string() }))
    .output(z.object({ uploadUrl: z.string(), avatarUrl: z.string() }))
    .handler(async ({ input, context }) => {
      const userId = context.user.id;
      const extension = input.contentType.split("/")[1];
      const key = `avatars/${userId}-${Date.now()}.${extension}`;

      const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(
        key,
        input.contentType,
      );
      const avatarUrl = context.cradle.s3Service.getAssetUrl(key);

      return {
        uploadUrl,
        avatarUrl,
      };
    }),

  confirmAvatarUpload: protectedRouter
    .input(z.object({ avatarUrl: z.string() }))
    .output(USER_SCHEMA)
    .handler(async ({ input, context }) => {
      const userId = context.user.id;

      const updatedUser = await context.cradle.userRepository.updateAvatarUrl(
        userId,
        input.avatarUrl,
      );

      if (!updatedUser) {
        throw new Error("User not found after update");
      }

      return withSignedAvatarUrl(
        updatedUser,
        context.cradle.s3Service,
        context.cradle.userRepository,
      );
    }),
});
