import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { orpc } from "@/lib/api";

export function MatchBadge() {
  const { data } = useQuery({
    ...orpc.matches.count.queryOptions(),
    // Fail silently if the query fails
    throwOnError: false,
  });

  const activeMatchCount = data?.activeCount || 0;

  if (activeMatchCount === 0) {
    return null;
  }

  return (
    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
      {activeMatchCount}
    </Badge>
  );
}
