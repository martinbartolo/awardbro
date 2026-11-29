import { expect, type Page, test } from "@playwright/test";

import { fixedShow } from "./fixed-show";

/**
 * Screenshot comparisons of the big screen and a voter's phone, so a later change can't alter the
 * design without anyone noticing. Each test writes its own fixed show (fixed-show.ts), so the
 * pictures match on every run.
 *
 * Fonts render differently on each operating system, so they're compared on Linux only, where CI
 * runs. To update the references after an intended change, see "End-to-end tests" in
 * docs/development.md.
 */
test.skip(
  process.platform !== "linux",
  "Screenshots are compared on Linux, as in CI",
);

/** The big screen as a TV shows it */
const TV = { width: 1440, height: 810 };

/** Opens a page and waits until it has settled: fonts loaded, nothing moving */
async function settled(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  // The page fades its scenes in
  await page.waitForTimeout(800);
}

test.describe("the big screen", () => {
  test.use({ viewport: TV, reducedMotion: "reduce" });

  test("before the reveal: how to join and the live count", async ({
    page,
  }) => {
    await fixedShow("SH0A");
    await settled(page, "/present/SH0A");
    await expect(page.getByRole("status", { name: "Total votes" })).toHaveText(
      "23",
    );
    await expect(page).toHaveScreenshot("present-voting.png");
  });

  test("after the reveal: the podium", async ({ page }) => {
    await fixedShow("SH0B", { votingClosed: true, revealed: true });
    await settled(page, "/present/SH0B");
    await expect(page).toHaveScreenshot("present-revealed.png");
  });

  test("winner only", async ({ page }) => {
    await fixedShow("SH0C", {
      votingClosed: true,
      revealed: true,
      winnerOnly: true,
    });
    await settled(page, "/present/SH0C");
    await expect(page).toHaveScreenshot("present-winner-only.png");
  });

  test("vote counts hidden", async ({ page }) => {
    await fixedShow("SH0D", {
      votingClosed: true,
      revealed: true,
      hideVoteCounts: true,
    });
    await settled(page, "/present/SH0D");
    await expect(page).toHaveScreenshot("present-counts-hidden.png");
  });
});

test.describe("a voter's phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });

  test("voting, in both themes", async ({ page }) => {
    await fixedShow("SH0E");
    for (const scheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await settled(page, "/vote/SH0E");
      await expect(page).toHaveScreenshot(`vote-${scheme}.png`);
    }
  });

  test("a vote in", async ({ page }) => {
    await fixedShow("SH0F");
    await settled(page, "/vote/SH0F");
    await page.getByRole("radio", { name: /^The karaoke duet/ }).click();
    await page
      .getByRole("button", { name: "Vote for The karaoke duet" })
      .click();
    await expect(page.getByText("Your vote is in")).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot("vote-in.png");
  });
});
