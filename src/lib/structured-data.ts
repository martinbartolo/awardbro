import { type Graph, type Thing, type WithContext } from "schema-dts";

import { OPEN_GRAPH, SITE_DESCRIPTION, SITE_LOGO, SITE_URL } from "~/lib/site";

/** JSON-LD for one page: a single item, or several linked by their @id */
export type StructuredData = WithContext<Thing> | Graph;

const PUBLISHER = { "@id": new URL("/#organization", SITE_URL).href };

/**
 * The homepage's JSON-LD: who runs the site (its name and logo in search results), the site
 * itself (its name in search results), and the app, free to use. The site and the app name the
 * organization by its @id, so search engines read it as one entity.
 */
export const HOME_STRUCTURED_DATA: Graph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      ...PUBLISHER,
      name: OPEN_GRAPH.siteName,
      url: SITE_URL.href,
      logo: new URL(SITE_LOGO, SITE_URL).href,
    },
    {
      "@type": "WebSite",
      "@id": new URL("/#website", SITE_URL).href,
      name: OPEN_GRAPH.siteName,
      url: SITE_URL.href,
      publisher: PUBLISHER,
    },
    {
      "@type": "WebApplication",
      "@id": new URL("/#app", SITE_URL).href,
      name: OPEN_GRAPH.siteName,
      description: SITE_DESCRIPTION,
      url: SITE_URL.href,
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: PUBLISHER,
    },
  ],
};

/**
 * JSON for a `<script type="application/ld+json">`. `<` is escaped, so no text in it can end
 * the script early (`</script>`) or open a comment; JSON parsers read `<` as `<`.
 */
export function serializeJsonLd(data: StructuredData): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
