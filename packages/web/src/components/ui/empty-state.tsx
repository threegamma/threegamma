interface EmptyStateProps {
  title?: string;
  description?: React.ReactNode;
  searchQuery?: string;
}

export function EmptyState({ title, description, searchQuery }: EmptyStateProps) {
  const defaultTitle = searchQuery
    ? `No games found matching "${searchQuery}"`
    : "No games available";
  const displayTitle = title || defaultTitle;

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <p className="text-lg text-muted-foreground">{displayTitle}</p>
      {description && <p className="text-sm text-muted-foreground mt-2">{description}</p>}
    </div>
  );
}
