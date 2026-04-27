export const LAUNCH_USER_GAME_LIMIT = 3;

export function isLaunchUser(user: {
  authProvider?: string | null;
  isAnonymous?: boolean | null;
}): boolean {
  return user.authProvider === "launch" || user.isAnonymous === true;
}
