import { type MetadataRoute } from "next";

import { absoluteUrl } from "~/lib/site";
import { IDEAS_PATH, ideasPath, TEMPLATES } from "~/lib/templates";

type Entry = MetadataRoute.Sitemap[number];

const page = (
  path: string,
  changeFrequency: Entry["changeFrequency"],
  priority: number,
): Entry => ({ url: absoluteUrl(path), changeFrequency, priority });

/**
 * The pages meant for search: the homepage, the create page and the award ideas. Shows' own pages
 * are noindex, and their room codes aren't listed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    page("/", "weekly", 1),
    page("/create", "monthly", 0.9),
    page(IDEAS_PATH, "monthly", 0.8),
    ...TEMPLATES.map(template => page(ideasPath(template), "monthly", 0.7)),
  ];
}
