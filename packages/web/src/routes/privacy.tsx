import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/legal/LegalDocumentPage";

function PrivacyPage() {
  return <LegalDocumentPage docType="privacy" />;
}

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});
