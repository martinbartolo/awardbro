import { expect, test } from "@playwright/test";

import { fixedShow } from "./fixed-show";

/** Fetches a page's preview image, from its og:image tag (whose address is the live site's) */
async function previewImage(
  page: import("@playwright/test").Page,
  request: import("@playwright/test").APIRequestContext,
) {
  const tag = page.locator('meta[property="og:image"]');
  const { pathname, search } = new URL((await tag.getAttribute("content"))!);
  return request.get(pathname + search);
}

test("a shared show link's preview names the show, and its image can be cached", async ({
  page,
  request,
}) => {
  await fixedShow("PV0A");

  const pages: [path: string, title: string][] = [
    ["/vote/PV0A", "Vote in The Office Awards | AwardBro"],
    ["/present/PV0A", "The Office Awards on the big screen | AwardBro"],
  ];
  for (const [path, title] of pages) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    const image = await previewImage(page, request);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    expect(image.headers()["cache-control"]).toContain("s-maxage=86400");
    // Preview bots fetch it without cookies: one set here would keep it out of the CDN's cache
    expect(image.headers()["set-cookie"]).toBeUndefined();
  }
});

test("a link to a show that isn't there still gets a preview image", async ({
  request,
}) => {
  const image = await request.get("/vote/ZZ0Z/opengraph-image");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
});
