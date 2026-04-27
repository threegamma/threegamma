import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  showFooter?: boolean;
  centered?: boolean;
}

export function PageContainer({
  children,
  className,
  showFooter = true,
  centered = false,
}: PageContainerProps) {
  return (
    <div className="flex h-full flex-1 flex-col">
      <Container
        className={cn("flex h-full flex-1 flex-col py-4 md:py-6", centered && "mx-auto", className)}
      >
        {children}
      </Container>
      {showFooter ? <Footer className="mt-auto" /> : null}
    </div>
  );
}
