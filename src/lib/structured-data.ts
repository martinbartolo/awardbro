import { type Graph, type Thing, type WithContext } from "schema-dts";

import {
  absoluteUrl,
  OPEN_GRAPH,
  SITE_DESCRIPTION,
  SITE_LOGO,
  SITE_URL,
} from "~/lib/site";
import { IDEAS_PATH, ideasPath, type Template } from "~/lib/templates";

/** JSON-LD for one page: a single item, or several linked by their @id */
export type StructuredData = WithContext<Thing> | Graph;

const PUBLISHER = { "@id": absoluteUrl("/#organization") };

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
      logo: absoluteUrl(SITE_LOGO),
    },
    {
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: OPEN_GRAPH.siteName,
      url: SITE_URL.href,
      publisher: PUBLISHER,
    },
    {
      "@type": "WebApplication",
      "@id": absoluteUrl("/#app"),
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

/** Where a page sits under the homepage, for the trail search results can show above it */
const breadcrumbs = (trail: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList" as const,
  itemListElement: [{ name: OPEN_GRAPH.siteName, path: "/" }, ...trail].map(
    (crumb, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    }),
  ),
});

const IDEAS = { name: "Award ideas", path: IDEAS_PATH };

/** The ideas index: its place under the homepage */
export const IDEAS_INDEX_STRUCTURED_DATA: Graph = {
  "@context": "https://schema.org",
  "@graph": [breadcrumbs([IDEAS])],
};

/** An ideas page: its categories as a list, and its place under the ideas index */
export const ideasStructuredData = (template: Template): Graph => {
  const path = ideasPath(template);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemList",
        name: template.page.heading,
        url: absoluteUrl(path),
        numberOfItems: template.categories.length,
        itemListElement: template.categories.map((category, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: category.name,
          description: category.line,
        })),
      },
      breadcrumbs([IDEAS, { name: template.page.heading, path }]),
    ],
  };
};

/**
 * JSON for a `<script type="application/ld+json">`. `<` is escaped, so no text in it can end
 * the script early (`</script>`) or open a comment; JSON parsers read `<` as `<`.
 */
export function serializeJsonLd(data: StructuredData): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
