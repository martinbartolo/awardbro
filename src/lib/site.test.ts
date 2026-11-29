import { describe, expect, it } from "vitest";

import { HOME_IMAGE, pageOpenGraph } from "~/lib/site";

describe("pageOpenGraph", () => {
  it("leaves out the image, so Next uses the page's own opengraph-image", () => {
    expect(pageOpenGraph("/vote/K7QF")).toEqual({
      type: "website",
      siteName: "AwardBro",
      url: "/vote/K7QF",
    });
  });

  it("names an image with its alt text and size", () => {
    expect(pageOpenGraph("/create", HOME_IMAGE).images).toEqual([
      { ...HOME_IMAGE, width: 1200, height: 630 },
    ]);
  });
});
