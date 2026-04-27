import { z } from "zod";

export const LEGAL_DOCUMENT_TYPE_SCHEMA = z.enum(["tos", "privacy"]);

export const LEGAL_DOCUMENT_SCHEMA = z.object({
  docType: LEGAL_DOCUMENT_TYPE_SCHEMA,
  currentVersion: z.string().min(1),
  effectiveAt: z.date(),
});

export const LEGAL_DOCUMENTS_SCHEMA = z.object({
  tos: LEGAL_DOCUMENT_SCHEMA,
  privacy: LEGAL_DOCUMENT_SCHEMA,
});

export const LEGAL_DOCUMENT_CONTENT_SCHEMA = z.object({
  docType: LEGAL_DOCUMENT_TYPE_SCHEMA,
  currentVersion: z.string().min(1),
  content: z.string(),
});

export type LegalDocumentType = z.infer<typeof LEGAL_DOCUMENT_TYPE_SCHEMA>;
export type LegalDocument = z.infer<typeof LEGAL_DOCUMENT_SCHEMA>;
export type LegalDocuments = z.infer<typeof LEGAL_DOCUMENTS_SCHEMA>;
export type LegalDocumentContent = z.infer<typeof LEGAL_DOCUMENT_CONTENT_SCHEMA>;

export interface LegalAcceptanceUserFields {
  isAnonymous?: boolean | null;
  authProvider?: string | null;
  tosAcceptedVersion?: string | null;
  privacyPolicyAcceptedVersion?: string | null;
}

export function isLaunchOrAnonymousUser(
  user: LegalAcceptanceUserFields | null | undefined,
): boolean {
  if (!user) return false;
  return user.isAnonymous === true || user.authProvider === "launch";
}

export function userNeedsLegalAcceptance(
  user: LegalAcceptanceUserFields | null | undefined,
  legalDocuments: Pick<LegalDocuments, "tos" | "privacy">,
): boolean {
  if (!user || isLaunchOrAnonymousUser(user)) {
    return false;
  }
  return (
    user.tosAcceptedVersion !== legalDocuments.tos.currentVersion ||
    user.privacyPolicyAcceptedVersion !== legalDocuments.privacy.currentVersion
  );
}
