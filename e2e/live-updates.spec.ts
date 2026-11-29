import { type Page } from "@playwright/test";

import {
  addCategory,
  addNomination,
  createShow,
  expect,
  expectResults,
  outcome,
  runShow,
  runStep,
  test,
  vote,
  waitForCategory,
} from "./show";

/**
 * Pages fetch the show anyway every 30 seconds (FALLBACK_REFETCH_MS). Anything they show well
 * before that came from a live event. 10 seconds, not less: with the whole suite running side by
 * side (the accessibility scans and screenshots too), an event's fetch can take several seconds.
 */
const LIVE = { timeout: 10_000 };

/** The live count of votes on the big screen */
const totalVotes = (screen: Page) =>
  screen.getByRole("status", { name: "Total votes" });

/**
 * A show with one normal category, with the big screen and a voter's phone on it. With
 * `screenOffline`, the big screen can't get live events until the test lets it.
 */
async function openShow(
  visit: (v?: { phone?: boolean }) => Promise<Page>,
  { screenOffline = false } = {},
) {
  const host = await visit();
  const code = await createShow(host, {
    name: "Live Awards",
    password: "live",
  });
  await addCategory(host, { name: "Best Film", type: "NORMAL" });
  for (const film of ["Dune", "Barbie"]) {
    await addNomination(host, "Best Film", { name: film });
  }
  await runShow(host);

  const screen = await visit();
  if (screenOffline) {
    await screen.route("**/api/shows/*/events", route => route.abort());
  }
  await screen.goto(`/present/${code}`);
  await expect(screen.getByText("Waiting for the next award.")).toBeVisible();
  const voter = await visit({ phone: true });
  await voter.goto(`/vote/${code}`);
  await expect(voter.getByText("Waiting for the next award.")).toBeVisible();

  return { host, screen, voter };
}

test("the big screen and phones follow the show as it happens", async ({
  visit,
}) => {
  const { host, screen, voter } = await openShow(visit);

  await runStep(host, "Best Film", "Open voting", "Voting");
  await waitForCategory(screen, "Best Film", LIVE);
  await waitForCategory(voter, "Best Film", LIVE);
  await expect(totalVotes(screen)).toHaveText("0");

  await vote(voter, "Dune");
  await expect(totalVotes(screen)).toHaveText("1", LIVE);

  await runStep(host, "Best Film", "Close voting", "Voting closed");
  await expect(outcome(voter, "Voting has closed")).toBeVisible(LIVE);
  await runStep(host, "Best Film", "Reveal the winner", "Revealed");
  await expectResults(
    screen,
    "Best Film",
    [
      ["Dune", "1 vote"],
      ["Barbie", "0 votes"],
    ],
    LIVE,
  );
});

test("the big screen catches up with what it missed while it couldn't listen", async ({
  visit,
}) => {
  const { host, screen, voter } = await openShow(visit, {
    screenOffline: true,
  });
  // The host's run view and the phone still get live events
  await runStep(host, "Best Film", "Open voting", "Voting");
  await waitForCategory(voter, "Best Film");
  await vote(voter, "Dune");
  // Long enough for a live event to have shown up, well short of the 30-second fallback
  await screen.waitForTimeout(3_000);
  await expect(screen.getByText("Waiting for the next award.")).toBeVisible();

  // It can connect again (`EventSource` keeps trying), and fetches what changed meanwhile
  await screen.unroute("**/api/shows/*/events");
  await waitForCategory(screen, "Best Film", { timeout: 15_000 });
  await expect(totalVotes(screen)).toHaveText("1");
});

test("the big screen follows the theme the host picks for it", async ({
  visit,
}) => {
  const { host, screen } = await openShow(visit);
  // Dark by default: the page's own colours, with nothing on <html>
  const page = screen.locator("html");
  await expect(page).not.toHaveAttribute("data-theme");

  await host.goBack();
  await host.getByRole("radio", { name: "Light" }).click();
  await expect(host.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(page).toHaveAttribute("data-theme", "light", LIVE);

  await host.getByRole("radio", { name: "Dark" }).click();
  await expect(page).not.toHaveAttribute("data-theme", LIVE);
});
