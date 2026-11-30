import {
  addCategory,
  addNomination,
  categoryCard,
  createShow,
  expect,
  rank,
  runShow,
  runStep,
  test,
  waitForCategory,
} from "./show";

test("a ranking with fewer nominations than places can be voted on", async ({
  visit,
}) => {
  const host = await visit();
  const code = await createShow(host, {
    name: "Family Awards",
    password: "gravy",
  });
  await addCategory(host, {
    name: "Top 3 Moments",
    type: "RANKING",
    rankingTop: 3,
  });
  await addNomination(host, "Top 3 Moments", { name: "The Wedding" });
  await addNomination(host, "Top 3 Moments", { name: "The Trip" });
  // The manage page says what voters will rank
  await expect(
    categoryCard(host, "Top 3 Moments").getByText(
      "Voters rank 2 instead of 3 until it has 3 nominations.",
    ),
  ).toBeVisible();

  const voter = await visit({ phone: true });
  await voter.goto(`/vote/${code}`);
  await runShow(host);
  await runStep(host, "Top 3 Moments", "Open voting", "Voting");
  await waitForCategory(voter, "Top 3 Moments");

  // Both, then "Submit my top 2"
  await rank(voter, ["The Wedding", "The Trip"]);
});
