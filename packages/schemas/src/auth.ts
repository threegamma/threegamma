import { z } from "zod";

/** Keep in sync with `packages/utils/src/username.ts`. */
const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 32;

export const usernameSchema = z
  .string()
  .min(USERNAME_MIN_LENGTH, `Username must be at least ${USERNAME_MIN_LENGTH} characters`)
  .max(USERNAME_MAX_LENGTH, `Username must be at most ${USERNAME_MAX_LENGTH} characters`)
  .regex(/^[a-z0-9-]+$/i, "Username can only contain letters, numbers, and hyphens")
  .refine((val) => !val.startsWith("-") && !val.endsWith("-"), {
    message: "Username cannot start or end with a hyphen",
  })
  .refine((val) => !val.includes("--"), {
    message: "Username cannot contain consecutive hyphens",
  });

export const SIGN_UP_SCHEMA = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  username: usernameSchema,
  source: z.string().max(64).nullish(),
});

export const START_PENDING_SIGNUP_SCHEMA = z.object({
  email: z.string().email("Valid email is required"),
});

export const GET_PENDING_SIGNUP_SCHEMA = z.object({
  token: z.string().min(1, "Token is required"),
});

export const COMPLETE_PENDING_SIGNUP_SCHEMA = z.object({
  token: z.string().min(1, "Token is required"),
  name: z.string().min(1, "Name is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  username: usernameSchema,
  source: z.string().max(64).nullish(),
});

export const SIGN_IN_SCHEMA = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const USER_SCHEMA = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  image: z.string().nullish(),
  username: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  tableColor: z.string().nullish(),
  authProvider: z.string().nullish(),
  isAnonymous: z.boolean().nullish(),
  admin: z.boolean().nullish(),
  source: z.string().nullish(),
  sessionTokenLimit: z.number().nullish(),
  userTokenLimit: z.number().nullish(),
  tosAcceptedVersion: z.string().nullish(),
  privacyPolicyAcceptedVersion: z.string().nullish(),
  needsLegalAcceptance: z.boolean().nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const AUTH_RESPONSE_SCHEMA = z.object({
  token: z.string(),
  user: USER_SCHEMA,
});

export const BASIC_SUCCESS_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const PENDING_SIGNUP_SCHEMA = z.object({
  email: z.string().email(),
});

// Password reset schemas
export const FORGOT_PASSWORD_SCHEMA = z.object({
  email: z.string().email("Valid email is required"),
});

export const RESET_PASSWORD_SCHEMA = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

// User preferences schemas
export const UPDATE_USERNAME_SCHEMA = z.object({
  username: usernameSchema,
});

export const CHECK_USERNAME_AVAILABILITY_SCHEMA = z.object({
  username: z.string().min(USERNAME_MIN_LENGTH).max(USERNAME_MAX_LENGTH),
});

// Type exports
export type SignUp = z.infer<typeof SIGN_UP_SCHEMA>;
export type StartPendingSignup = z.infer<typeof START_PENDING_SIGNUP_SCHEMA>;
export type GetPendingSignup = z.infer<typeof GET_PENDING_SIGNUP_SCHEMA>;
export type CompletePendingSignup = z.infer<typeof COMPLETE_PENDING_SIGNUP_SCHEMA>;
export type SignIn = z.infer<typeof SIGN_IN_SCHEMA>;
export type User = z.infer<typeof USER_SCHEMA>;
export type AuthResponse = z.infer<typeof AUTH_RESPONSE_SCHEMA>;
export type BasicSuccess = z.infer<typeof BASIC_SUCCESS_SCHEMA>;
export type PendingSignup = z.infer<typeof PENDING_SIGNUP_SCHEMA>;
export type ForgotPassword = z.infer<typeof FORGOT_PASSWORD_SCHEMA>;
export type ResetPassword = z.infer<typeof RESET_PASSWORD_SCHEMA>;
export type UpdateUsername = z.infer<typeof UPDATE_USERNAME_SCHEMA>;
export type CheckUsernameAvailability = z.infer<typeof CHECK_USERNAME_AVAILABILITY_SCHEMA>;
