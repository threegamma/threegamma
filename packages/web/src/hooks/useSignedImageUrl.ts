import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";

interface UseSignedImageUrlOptions {
  url: string | null | undefined;
  enabled?: boolean;
}

export function useSignedImageUrl({ url, enabled = true }: UseSignedImageUrlOptions) {
  return useQuery({
    ...orpc.games.signUrl.queryOptions({
      input: { url: url || "" },
    }),
    enabled: enabled && !!url,
    staleTime: 50 * 60 * 1000, // 50 minutes (signed URLs expire after 1 hour)
    gcTime: 60 * 60 * 1000, // 1 hour
    retry: 2, // Retry failed requests
  });
}
