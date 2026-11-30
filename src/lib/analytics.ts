import { showPaths } from "~/lib/join";

/** Where each show page's room code (or an old link's slug) starts, such as `/vote/` */
const SHOW_PAGE_PREFIXES = [
  ...new Set(Object.values(showPaths).map(path => path("\n").split("\n")[0]!)),
];

/**
 * The address Web Analytics and Speed Insights record for a page: a show page's room code
 * becomes `[code]`, so every show counts as one page and no codes are stored.
 */
export function withoutRoomCode(address: string): string {
  const url = new URL(address);
  // Typed addresses can have capitals (/Vote/K7QF), which reach the not-found page
  const path = url.pathname.toLowerCase();
  const prefix = SHOW_PAGE_PREFIXES.find(p => path.startsWith(p));
  if (prefix) {
    const rest = url.pathname.slice(prefix.length).replace(/^[^/]*/, "");
    url.pathname = `${prefix}[code]${rest}`;
  }
  return url.href;
}
