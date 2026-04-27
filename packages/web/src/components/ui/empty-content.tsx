interface EmptyContentProps {
  message: string;
}

export function EmptyContent({ message }: EmptyContentProps) {
  return (
    <p className="text-sm text-muted-foreground p-4 w-auto mx-auto justify-self-center">
      {message}
    </p>
  );
}
