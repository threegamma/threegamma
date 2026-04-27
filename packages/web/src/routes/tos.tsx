import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/legal/LegalDocumentPage";

function TosPage() {
  return <LegalDocumentPage docType="tos" />;
}

export const Route = createFileRoute("/tos")({
  component: TosPage,
});
