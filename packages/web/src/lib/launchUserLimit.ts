const LAUNCH_USER_LIMIT_BLOCKED_KEY = "launch-user-limit-blocked";

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function hasLaunchUserLimitBlock(): boolean {
  if (!canUseStorage()) return false;
  return window.localStorage.getItem(LAUNCH_USER_LIMIT_BLOCKED_KEY) === "1";
}

export function setLaunchUserLimitBlock() {
  if (!canUseStorage()) return;
  window.localStorage.setItem(LAUNCH_USER_LIMIT_BLOCKED_KEY, "1");
}

export function clearLaunchUserLimitBlock() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(LAUNCH_USER_LIMIT_BLOCKED_KEY);
}
