export function pathMatchesTab(pathname: string, tabPath: string): boolean {
  return pathname === tabPath || pathname.startsWith(`${tabPath}/`);
}

export interface NavTabDef {
  id: string;
  label: string;
  path: string;
}

export const NAV_TABS: NavTabDef[] = [
  { id: "discover", label: "Discover", path: "/discover" },
  { id: "sessions", label: "Create", path: "/sessions" },
  { id: "friends", label: "Friends", path: "/friends" },
];

export function getActiveTabId(pathname: string): string | undefined {
  if (pathname.startsWith("/admin")) return undefined;
  // /create is the sessions/Create tab for users without games
  if (pathname === "/create") return "sessions";
  return NAV_TABS.find((tab) => pathMatchesTab(pathname, tab.path))?.id ?? "discover";
}
