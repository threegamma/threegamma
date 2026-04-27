import { randomUUID } from "node:crypto";
import { type Kysely, sql } from "kysely";
import type { Database } from "../database";

export interface UserSettings {
  showInLeaderboard?: boolean;
}

export interface CurrentLegalDocument {
  docType: "tos" | "privacy";
  currentVersion: string;
  effectiveAt: Date;
}

export interface CurrentLegalDocuments {
  tos: CurrentLegalDocument;
  privacy: CurrentLegalDocument;
}

export interface LegalDocumentContent {
  docType: "tos" | "privacy";
  currentVersion: string;
  content: string;
}

function generateUserCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Legal documents are inserted via migrations and effectively never change at
// runtime. Cache the resolved "current" set in-process for a long time and
// expose `invalidateLegalDocumentsCache()` for the rare case where a process
// needs to pick up a new version without restarting.
const LEGAL_DOCUMENTS_CACHE_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

export class UserRepository {
  private database: Kysely<Database>;
  private legalDocumentsCache: { value: CurrentLegalDocuments; expiresAt: number } | undefined;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findByCode(code: string) {
    return await this.database
      .selectFrom("user")
      .selectAll()
      .where("code", "=", code.toUpperCase())
      .executeTakeFirst();
  }

  async assignCode(userId: string, maxRetries = 10): Promise<string> {
    for (let i = 0; i < maxRetries; i++) {
      const code = generateUserCode();
      try {
        await this.database
          .updateTable("user")
          .set({ code })
          .where("id", "=", userId)
          .where("code", "is", null)
          .execute();

        const user = await this.database
          .selectFrom("user")
          .select("code")
          .where("id", "=", userId)
          .executeTakeFirst();

        if (user?.code === code) return code;
        if (user?.code) return user.code;
      } catch {
        // unique constraint violation — retry with new code
      }
    }
    throw new Error("Failed to generate unique user code");
  }

  async findByEmail(email: string) {
    return await this.database
      .selectFrom("user")
      .select("id")
      .where("email", "=", email)
      .executeTakeFirst();
  }

  async findById(userId: string) {
    return await this.database
      .selectFrom("user")
      .selectAll()
      .where("id", "=", userId)
      .executeTakeFirst();
  }

  async findByUsername(username: string, authProvider: string = "fifthdoor") {
    return await this.database
      .selectFrom("user")
      .selectAll()
      .where("username", "=", username)
      .where("authProvider", "=", authProvider)
      .executeTakeFirst();
  }

  async findByExternalId(externalId: string, authProvider: string) {
    return await this.database
      .selectFrom("user")
      .selectAll()
      .where("externalId", "=", externalId)
      .where("authProvider", "=", authProvider)
      .executeTakeFirst();
  }

  async isUsernameAvailable(
    username: string,
    authProvider: string = "fifthdoor",
  ): Promise<boolean> {
    const user = await this.database
      .selectFrom("user")
      .select("id")
      .where("username", "=", username)
      .where("authProvider", "=", authProvider)
      .executeTakeFirst();

    return !user;
  }

  async update(
    userId: string,
    data: Partial<
      Pick<
        Database["user"],
        "username" | "source" | "avatarUrl" | "tosAcceptedVersion" | "privacyPolicyAcceptedVersion"
      >
    >,
  ) {
    return await this.database
      .updateTable("user")
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where("id", "=", userId)
      .returningAll()
      .executeTakeFirst();
  }

  async updateUsername(userId: string, username: string) {
    return this.update(userId, { username });
  }

  async updateAvatarUrl(userId: string, avatarUrl: string) {
    return this.update(userId, { avatarUrl });
  }

  async updateLegalAcceptance(
    userId: string,
    versions: Pick<Database["user"], "tosAcceptedVersion" | "privacyPolicyAcceptedVersion">,
  ) {
    return this.update(userId, versions);
  }

  private latestLegalDocQuery(docType: "tos" | "privacy") {
    return this.database
      .selectFrom("legalDocumentVersions")
      .where("docType", "=", docType)
      .orderBy("effectiveAt", "desc")
      .limit(1);
  }

  async getCurrentLegalDocuments(): Promise<CurrentLegalDocuments> {
    const cached = this.legalDocumentsCache;
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const [tos, privacy] = await Promise.all([
      this.latestLegalDocQuery("tos").select(["docType", "id", "effectiveAt"]).executeTakeFirst(),
      this.latestLegalDocQuery("privacy")
        .select(["docType", "id", "effectiveAt"])
        .executeTakeFirst(),
    ]);

    if (!tos || !privacy) {
      throw new Error("Missing legal document versions");
    }

    const value: CurrentLegalDocuments = {
      tos: {
        docType: "tos",
        currentVersion: String(tos.id),
        effectiveAt: tos.effectiveAt,
      },
      privacy: {
        docType: "privacy",
        currentVersion: String(privacy.id),
        effectiveAt: privacy.effectiveAt,
      },
    };

    this.legalDocumentsCache = {
      value,
      expiresAt: Date.now() + LEGAL_DOCUMENTS_CACHE_TTL_MS,
    };

    return value;
  }

  invalidateLegalDocumentsCache(): void {
    this.legalDocumentsCache = undefined;
  }

  async getLegalDocumentContent(docType: "tos" | "privacy"): Promise<LegalDocumentContent | null> {
    const row = await this.latestLegalDocQuery(docType)
      .select(["docType", "id", "content"])
      .executeTakeFirst();

    if (!row) return null;

    return {
      docType: row.docType as "tos" | "privacy",
      currentVersion: String(row.id),
      content: row.content,
    };
  }

  async findOrCreateExternalUser(params: {
    externalId: string;
    authProvider: string;
    username: string;
    avatarUrl?: string;
  }) {
    const { externalId, username, authProvider, avatarUrl } = params;

    // Validate authProvider is not "fifthdoor" (internal users should use Better Auth)
    if (authProvider === "fifthdoor") {
      throw new Error(
        "Cannot create external user with authProvider 'fifthdoor'. Use Better Auth for internal users.",
      );
    }

    // Try to find existing user with this external_id and auth provider
    const existingUser = await this.findByExternalId(externalId, authProvider);

    if (existingUser) {
      // Update avatar URL if provided and different from current
      if (avatarUrl && existingUser.avatarUrl !== avatarUrl) {
        await this.updateAvatarUrl(existingUser.id, avatarUrl);
        return { ...existingUser, avatarUrl };
      }
      return existingUser;
    }

    // Create new external user
    // Generate placeholder email that satisfies Better Auth's email requirement
    const placeholderEmail = `${authProvider}_${username}@external.fifthdoor.com`;

    // Check if email already exists (shouldn't happen, but be safe)
    const existingEmail = await this.findByEmail(placeholderEmail);
    if (existingEmail) {
      // If email exists, return that user (edge case)
      return await this.findById(existingEmail.id);
    }

    // Generate UUID for user ID (matching Better Auth's format)
    const userId = randomUUID();

    // Insert new user directly into database
    const newUser = await this.database
      .insertInto("user")
      .values({
        id: userId,
        email: placeholderEmail,
        name: username,
        username,
        authProvider,
        externalId,
        emailVerified: true, // External users don't need email verification
        avatarUrl: avatarUrl ?? null,
        image: null,
        admin: false,
        tableColor: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return newUser;
  }

  async updateSettings(userId: string, settings: Partial<UserSettings>) {
    return await this.database
      .updateTable("user")
      .set({
        settings: sql`COALESCE(settings, '{}'::jsonb) || ${JSON.stringify(settings)}::jsonb`,
        updatedAt: new Date(),
      })
      .where("id", "=", userId)
      .returning(["id", "settings"])
      .executeTakeFirst();
  }
}
