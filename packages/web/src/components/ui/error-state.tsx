import { Link } from "@tanstack/react-router";

interface ErrorStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  className?: string;
}

export function ErrorState({
  title,
  description,
  actionLabel,
  actionTo,
  className = "container mx-auto px-4 py-8 max-w-4xl",
}: ErrorStateProps) {
  return (
    <div className={className}>
      <div className="text-center py-12">
        <h1 className="text-2xl font-bold mb-2">{title}</h1>
        <p className="text-muted-foreground mb-6">{description}</p>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90 transition-colors inline-block"
          >
            {actionLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
