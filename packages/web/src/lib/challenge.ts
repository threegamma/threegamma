import { toast } from "sonner";
import { orpcClient } from "./api";

export async function copyChallengeLinkToClipboard(gameId: number, isPuzzle: boolean) {
  try {
    const { code } = await orpcClient.friends.getMyCode();
    const params = new URLSearchParams();
    params.set("gameId", String(gameId));
    if (isPuzzle) params.set("puzzles", "true");
    const qs = params.toString();
    const url = `${window.location.origin}/friend/${code}${qs ? `?${qs}` : ""}`;
    await navigator.clipboard.writeText(url);
    toast.success("Challenge link copied!");
  } catch {
    toast.error("Failed to copy challenge link");
  }
}
