/**
 * The site's canonical address. awardbro.com redirects here (308), so every URL
 * given to search engines and link previews uses this host. Previews keep it
 * too: their pages are never indexed.
 */
export const SITE_URL = new URL("https://www.awardbro.com");

/** A path's full address on the canonical host */
export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href;

/**
 * The homepage hero's headline and the line under it. The homepage's preview image draws them
 * too, so a shared link says what the page says.
 */
export const HOME_HEADLINE = "Your group's awards night, sorted.";
export const HOME_LINE =
  "Make up the categories, everyone votes on their phone, and the winners are revealed one by one on the big screen.";

/** The homepage's title and description, also the fallback for pages without their own. */
export const SITE_TITLE = "AwardBro: Make your own award show with live voting";
export const SITE_DESCRIPTION = `${HOME_LINE} Free, no accounts.`;

/** The layout's openGraph. Pages without their own get the image from app/opengraph-image.tsx. */
export const OPEN_GRAPH = { type: "website", siteName: "AwardBro" } as const;

/**
 * A page's openGraph, which replaces the layout's rather than adding to it. Next fills in the
 * title and description from the page's own, the twitter tags from these, and the image from an
 * opengraph-image in the page's folder (the homepage's and the show pages'). A page without one
 * names the homepage's (`HOME_IMAGE`), since its own openGraph drops the layout's.
 */
export function pageOpenGraph(
  url: string,
  image?: { url: string; alt: string },
) {
  return {
    ...OPEN_GRAPH,
    url,
    ...(image && { images: [{ ...image, width: 1200, height: 630 }] }),
  };
}

/** What the big screen's page is for: its description, and the line on its preview image */
export const SCREEN_LINE =
  "Put this on the TV. The live count and the reveal play here.";

/** The site's logo, drawn by `pnpm icons`: the largest plain icon, for the web manifest and search results */
export const SITE_LOGO = "/icons/icon-512.png";

/** The homepage's preview image (app/opengraph-image.tsx), for pages that name it */
export const HOME_IMAGE = {
  url: "/opengraph-image",
  alt: `AwardBro: ${HOME_HEADLINE}`,
};
