import { describe, expect, it } from "vitest";

import { SITE_URL } from "~/lib/site";
import { HOME_STRUCTURED_DATA, serializeJsonLd } from "~/lib/structured-data";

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
