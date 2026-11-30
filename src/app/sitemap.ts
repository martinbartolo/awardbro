import { type MetadataRoute } from "next";

import { SITE_URL } from "~/lib/site";
import { TEMPLATES } from "~/lib/templates";

const page = (
  path: string,
  changeFrequency: "weekly" | "monthly",
  priority: number,
) => ({ url: new URL(path, SITE_URL).href, changeFrequency, priority });

/**
 * The pages meant for search: the homepage, the create page and the award ideas. Shows' own pages
 * are noindex, and their room codes aren't listed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    page("/", "weekly", 1),
    page("/create", "monthly", 0.9),
    page("/ideas", "monthly", 0.8),
    ...TEMPLATES.map(template =>
      page(`/ideas/${template.page.slug}`, "monthly", 0.7),
    ),
  ];
}
