import type { ReactNode } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader, SubHeader } from "@/components/ui/page-header";

interface PageLayoutProps {
  title: string | ReactNode;
  description?: string | ReactNode;
  breadcrumb?: string | ReactNode;
  error?: string;
  actions?: ReactNode;
  icon?: ReactNode;
  className?: string;
  hideHeaderOnMobile?: boolean;
  showFooter?: boolean;
  children: ReactNode;
}

export function PageLayout({
  title,
  description,
  breadcrumb,
  error,
  actions,
  icon,
  className,
  hideHeaderOnMobile = false,
  showFooter = true,
  children,
}: PageLayoutProps) {
  return (
    <PageContainer className={className} showFooter={showFooter}>
      {breadcrumb && (
        <div className="mb-6">
          {typeof breadcrumb === "string" ? (
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage>{breadcrumb}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          ) : (
            breadcrumb
          )}
        </div>
      )}

      <div
        className={`flex flex-col md:flex-row md:items-end md:justify-between mb-4 md:mb-6 gap-4 w-full ${
          hideHeaderOnMobile ? "hidden md:flex" : ""
        }`}
      >
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {icon && <div className="shrink-0">{icon}</div>}
          <div className="min-w-0 flex-1">
            <PageHeader title={title} description={error || description} />
            {error && <SubHeader className="text-red-600">{error}</SubHeader>}
          </div>
        </div>
        {actions && <div className="w-full shrink-0 md:w-auto">{actions}</div>}
      </div>

      {children}
    </PageContainer>
  );
}
