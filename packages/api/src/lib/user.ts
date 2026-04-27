import type { User as DbUser, UserRepository } from "@fifth-door/db";
import { userNeedsLegalAcceptance } from "@fifth-door/schemas";
import type { Selectable } from "kysely";
import type { User } from "../auth";

/**
 * Convert a database user to the auth user type.
 * Computes `needsLegalAcceptance` against the current legal documents (the
 * repository keeps an in-process cache so this is effectively free) so we
 * never return a stale `false` for users that need to re-accept.
 */
export async function toAuthUser(
  dbUser: Selectable<DbUser>,
  userRepository: UserRepository,
): Promise<User> {
  const legalDocuments = await userRepository.getCurrentLegalDocuments();
  return {
    ...dbUser,
    needsLegalAcceptance: userNeedsLegalAcceptance(dbUser, legalDocuments),
    sessionTokenLimit: dbUser.sessionTokenLimit ? Number(dbUser.sessionTokenLimit) : undefined,
    userTokenLimit: dbUser.userTokenLimit ? Number(dbUser.userTokenLimit) : undefined,
  };
}
