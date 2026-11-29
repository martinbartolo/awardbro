/**
 * The site's canonical address. awardbro.com redirects here (308), so every URL
 * given to search engines and link previews uses this host. Previews keep it
 * too: their pages are never indexed.
 */
export const SITE_URL = new URL("https://www.awardbro.com");

/** The homepage's title and description, also the fallback for pages without their own. */
export const SITE_TITLE = "AwardBro: Make your own award show with live voting";
export const SITE_DESCRIPTION =
  "Make up the categories, everyone votes on their phone, and the winners are revealed one by one on the big screen. Free, no accounts.";
