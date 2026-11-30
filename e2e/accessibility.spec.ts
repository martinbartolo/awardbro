import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { fixedShow } from "./fixed-show";
import { createShow, settled } from "./show";

/**
 * axe accessibility scans of every page, in both themes: no serious or critical violations
 * (WCAG 2.2 A and AA). Minor and moderate ones are printed, not failed on.
 */
async function scan(page: Page, path: string) {
  await settled(page, path);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const blocking = violations.filter(
    v => v.impact === "serious" || v.impact === "critical",
  );
  for (const v of violations.filter(v => !blocking.includes(v))) {
    console.warn(`${path}: ${v.impact} ${v.id} (${v.nodes.length})`);
  }
  expect(
    blocking.map(v => ({
      rule: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map(n => n.target.join(" ")),
    })),
    `${path} has serious or critical accessibility violations`,
  ).toEqual([]);
}

for (const scheme of ["dark", "light"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme, reducedMotion: "reduce" });

    test("the homepage and the create page", async ({ page }) => {
      await scan(page, "/");
      await scan(page, "/create");
      await scan(page, "/ideas");
      await scan(page, "/ideas/office-awards");
    });

    test("the vote page, on a phone", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await fixedShow(scheme === "dark" ? "AX0A" : "AX0B");
      await scan(page, `/vote/${scheme === "dark" ? "AX0A" : "AX0B"}`);
    });

    test("the big screen, voting and revealed", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 810 });
      const [voting, revealed] =
        scheme === "dark" ? ["AX0C", "AX0D"] : ["AX0E", "AX0F"];
      await fixedShow(voting);
      await fixedShow(revealed, { votingClosed: true, revealed: true });
      await scan(page, `/present/${voting}`);
      await scan(page, `/present/${revealed}`);
    });

    test("the manage page, the run view and the password page", async ({
      browser,
      page,
      baseURL,
    }) => {
      const code = await createShow(page, {
        name: "Accessibility check",
        password: "a11y-check",
      });
      await scan(page, `/manage/${code}`);
      await scan(page, `/manage/${code}/run`);
      // Someone without the password
      const context = await browser.newContext({
        colorScheme: scheme,
        baseURL,
      });
      await scan(await context.newPage(), `/manage/${code}`);
      await context.close();
    });
  });
}
