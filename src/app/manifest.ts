import { type MetadataRoute } from "next";

import { OPEN_GRAPH, SITE_DESCRIPTION } from "~/lib/site";
import { THEME_BACKGROUND } from "~/lib/theme-background";

/**
 * How the site looks when it's added to a phone's home screen: its name, icons (`pnpm icons`)
 * and colours. No start_url, so it defaults to the page it was added from: a voter who adds
 * their show's vote page gets that show, not the homepage. "browser" makes it a shortcut that
 * opens in the browser rather than an installed app, so it always opens that address.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: OPEN_GRAPH.siteName,
    short_name: OPEN_GRAPH.siteName,
    description: SITE_DESCRIPTION,
    display: "browser",
    background_color: THEME_BACKGROUND.dark,
    theme_color: THEME_BACKGROUND.dark,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
