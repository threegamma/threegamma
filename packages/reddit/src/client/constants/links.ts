export const DISCORD_URL = "https://discord.gg/HCC76Zt82Y";
export const MAIN_SITE_URL = "https://play.fifthdoor.com";

// Hardcoded slugs for featured games - order determines display order
export const FEATURED_GAME_SLUGS: string[] = [
  // Game slugs, in order of priority
  "survey-says-daily",
  "password-daily",
  "plague-poker",
  "clown-car",
  "concentration",
];

export function getRedditPostUrl(subredditName: string, postId: string): string {
  return `https://reddit.com/r/${subredditName}/comments/${postId}`;
}

export function getGameUrl(slug: string): string {
  return `${MAIN_SITE_URL}/games/${slug}`;
}