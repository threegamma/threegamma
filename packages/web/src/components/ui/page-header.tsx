import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  actions?: React.ReactNode;
}

interface SubHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, className, actions }: PageHeaderProps) {
  return (
    <div className={cn("mb-2 w-full", className)}>
      <div className="flex items-start justify-between w-full">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight mb-2 md:mb-4">{title}</h1>
          {description && <p className="text-sm md:text-lg text-muted-foreground">{description}</p>}
        </div>
        {actions && (
          <div className="flex items-center gap-2 mt-1 flex-shrink-0 ml-4">{actions}</div>
        )}
      </div>
    </div>
  );
}

export function SubHeader({ children, className }: SubHeaderProps) {
  return <p className={cn("text-sm md:text-lg text-muted-foreground", className)}>{children}</p>;
}
