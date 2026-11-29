import { type StaticImageData } from "next/image";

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

/** The layout's openGraph. Pages without their own get the image from app/opengraph-image.png. */
export const OPEN_GRAPH = { type: "website", siteName: "AwardBro" } as const;

/**
 * A page's openGraph, which replaces the layout's rather than adding to it. Next fills in the
 * title and description from the page's own, and the twitter tags from these. The image is
 * named, since a page's own openGraph drops the layout's opengraph-image.png, and an
 * opengraph-image.png in a show's folder would be served through the device-cookie proxy
 * rather than as a static file.
 */
export function pageOpenGraph(url: string, image: StaticImageData) {
  return {
    ...OPEN_GRAPH,
    url,
    images: [{ url: image.src, width: image.width, height: image.height }],
  };
}
