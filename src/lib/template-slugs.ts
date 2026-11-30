/**
 * The templates' slugs, in their order (src/lib/templates.ts). Kept apart from the templates so
 * the form schemas, which every host page loads, don't bring the templates' copy along.
 */
export const TEMPLATE_SLUGS = [
  "office",
  "friends",
  "family",
  "sports-team",
  "oscars",
] as const;

export type TemplateSlug = (typeof TEMPLATE_SLUGS)[number];
