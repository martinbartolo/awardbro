import { type MetadataRoute } from "next";

import { SITE_URL } from "~/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Show pages stay open: link previews of a shared show need to read them, and search
      // engines need to read their noindex, which is what keeps them out of search.
      disallow: ["/api/"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
