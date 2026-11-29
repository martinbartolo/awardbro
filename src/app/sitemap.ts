import { type MetadataRoute } from "next";

import { SITE_URL } from "~/lib/site";

/** The pages meant for search. Shows' own pages are noindex, and their room codes aren't listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL.href, changeFrequency: "weekly", priority: 1 },
    {
      url: new URL("/create", SITE_URL).href,
      changeFrequency: "monthly",
      priority: 0.9,
    },
  ];
}
