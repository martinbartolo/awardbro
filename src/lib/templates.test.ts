import { describe, expect, it } from "vitest";

import { categoryFormSchema } from "~/lib/schemas";
import { TEMPLATE_SLUGS } from "~/lib/template-slugs";
import { TEMPLATES } from "~/lib/templates";

describe("TEMPLATES", () => {
  it("have the slugs the form schema accepts, each once and fit for a link", () => {
    expect(TEMPLATES.map(t => t.slug)).toEqual(TEMPLATE_SLUGS);
    for (const slug of TEMPLATE_SLUGS) expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it.each(TEMPLATES)(
    "$title has 6 to 10 categories, each one a host could add by hand",
    template => {
      expect(template.categories.length).toBeGreaterThanOrEqual(6);
      expect(template.categories.length).toBeLessThanOrEqual(10);
      const names = template.categories.map(c => c.name.toLowerCase());
      expect(new Set(names).size).toBe(names.length);

      for (const category of template.categories) {
        const parsed = categoryFormSchema.safeParse({
          sessionId: "show",
          sourceCategories: [],
          ...category,
        });
        expect(parsed.success, category.name).toBe(true);
      }
    },
  );
});
