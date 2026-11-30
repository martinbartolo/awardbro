import { describe, expect, it } from "vitest";

import { categoryFormSchema } from "~/lib/schemas";
import { TEMPLATE_SLUGS, TEMPLATES } from "~/lib/templates";

describe("TEMPLATES", () => {
  it("have different slugs that a link can carry", () => {
    expect(new Set(TEMPLATE_SLUGS).size).toBe(TEMPLATES.length);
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
