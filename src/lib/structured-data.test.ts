import { describe, expect, it } from "vitest";

import { SITE_URL } from "~/lib/site";
import {
  HOME_STRUCTURED_DATA,
  ideasStructuredData,
  serializeJsonLd,
} from "~/lib/structured-data";
import { findTemplatePage } from "~/lib/templates";

describe("HOME_STRUCTURED_DATA", () => {
  // As the page renders it
  const { "@graph": graph } = JSON.parse(
    serializeJsonLd(HOME_STRUCTURED_DATA),
  ) as { "@graph": Record<string, unknown>[] };
  const ofType = (type: string) => graph.find(node => node["@type"] === type);

  it("gives every address on the canonical host", () => {
    for (const node of graph) expect(node.url).toBe(SITE_URL.href);
    expect(ofType("Organization")?.logo).toMatch(
      /^https:\/\/www\.awardbro\.com\//,
    );
  });

  it("links the site and the app to the organization by its @id", () => {
    const organization = { "@id": ofType("Organization")?.["@id"] };
    expect(organization["@id"]).toBeTruthy();
    expect(ofType("WebSite")?.publisher).toEqual(organization);
    expect(ofType("WebApplication")?.publisher).toEqual(organization);
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so text can't close the script tag, and parses back the same", () => {
    const data = {
      "@context": "https://schema.org",
      "@type": "Thing",
      name: "</script><!-- x",
    } as const;
    const json = serializeJsonLd(data);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(data);
  });
});

describe("ideasStructuredData", () => {
  const template = findTemplatePage("office-awards")!;
  const { "@graph": graph } = JSON.parse(
    serializeJsonLd(ideasStructuredData(template)),
  ) as { "@graph": Record<string, unknown>[] };
  const [list, trail] = graph as [
    { itemListElement: { position: number; name: string }[] },
    { itemListElement: { name: string; item: string }[] },
  ];

  it("lists the template's categories in order", () => {
    expect(list.itemListElement.map(i => [i.position, i.name])).toEqual(
      template.categories.map((c, i) => [i + 1, c.name]),
    );
  });

  it("places the page under the homepage and the ideas index", () => {
    expect(trail.itemListElement.map(c => c.item)).toEqual([
      "https://www.awardbro.com/",
      "https://www.awardbro.com/ideas",
      "https://www.awardbro.com/ideas/office-awards",
    ]);
  });
});
