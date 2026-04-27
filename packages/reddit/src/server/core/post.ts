import { context, reddit } from "@devvit/web/server";

interface PostMetadata {
  date?: string;
  gameSlug?: string;
  contentKey?: string;
  postName?: string | null;
  playStyle?: "standard" | "daily" | null;
  /** Extra fields to store on the post (e.g. from subreddit mapping metadata) */
  extra?: Record<string, string>;
}

export const createPost = async (metadata?: PostMetadata) => {
  const { subredditName } = context;
  if (!subredditName) {
    throw new Error("subredditName is required");
  }

  const today = new Date().toISOString().split("T")[0] as string;
  const dateStr = metadata?.date ?? today;

  const postData: Record<string, string> = {
    date: dateStr,
    ...metadata?.extra,
  };

  if (metadata?.gameSlug) {
    postData.gameSlug = metadata.gameSlug;
  }
  if (metadata?.contentKey) {
    postData.contentKey = metadata.contentKey;
  }

  const baseName = metadata?.postName ?? "fifthdoor-dev";

  // Only include date suffix for daily games
  let postTitle = baseName;
  if (metadata?.playStyle === "daily") {
    const dateParts = dateStr.split("-");
    const year = dateParts[0];
    const month = dateParts[1];
    const day = dateParts[2];
    if (year && month && day) {
      postTitle = `${baseName} (${month}/${parseInt(day, 10)}/${year.slice(-2)})`;
    }
  }

  return await reddit.submitCustomPost({
    postData,
    subredditName: subredditName,
    title: postTitle,
  });
};
