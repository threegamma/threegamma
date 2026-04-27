import type { LegalDocumentType } from "@fifth-door/schemas";
import { Crepe } from "@milkdown/crepe";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";
import { useQuery } from "@tanstack/react-query";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { LogoLink } from "@/components/ui/logo";
import { orpc } from "@/lib/api";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/frame.css";

interface LegalDocumentPageProps {
  docType: LegalDocumentType;
}

interface MarkdownViewerProps {
  content: string;
}

function LegalHeader() {
  return (
    <nav className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <Container className="flex h-16 items-center py-0">
        <LogoLink className="shrink-0" />
      </Container>
    </nav>
  );
}

function MarkdownViewer({ content }: MarkdownViewerProps) {
  useEditor((root) => {
    const editor = new Crepe({ root, defaultValue: content });
    editor.setReadonly(true);
    return editor;
  });

  return <Milkdown />;
}

export function LegalDocumentPage({ docType }: LegalDocumentPageProps) {
  const { data, isPending, error } = useQuery(
    orpc.user.getLegalDocumentContent.queryOptions({ input: { docType } }),
  );

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <LegalHeader />
      <main className="flex-1 py-12 px-4">
        {isPending ? (
          <LoadingState message="Loading..." />
        ) : error ? (
          <ErrorState title="Failed to load document" description="Please try again later." />
        ) : (
          <div className="mx-auto max-w-3xl prose prose-sm">
            <MilkdownProvider key={data.currentVersion}>
              <MarkdownViewer content={data.content} />
            </MilkdownProvider>
          </div>
        )}
      </main>
    </div>
  );
}
