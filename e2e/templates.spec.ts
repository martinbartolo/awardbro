import { findTemplate } from "../src/lib/templates";
import { categoryCard, createShow, expect, test } from "./show";

test("a show can start from a template's categories", async ({ visit }) => {
  const host = await visit();
  await createShow(host, {
    name: "Friends Awards",
    password: "brunch",
    template: "Friends",
  });
  for (const category of findTemplate("friends")!.categories) {
    await expect(categoryCard(host, category.name)).toBeVisible();
  }
});

test("the create page picks a template from a link, and says what it adds", async ({
  visit,
}) => {
  const host = await visit({ phone: true });
  await host.goto("/create?template=oscars");
  await expect(
    host.getByRole("radio", { name: "Oscars night", exact: true }),
  ).toBeChecked();
  await expect(host.getByText(/^Starts with Best Picture, /)).toBeVisible();

  // An unknown template is ignored: nothing is added unless the host picks one
  await host.goto("/create?template=nope");
  await expect(
    host.getByRole("radio", { name: "My own categories" }),
  ).toBeChecked();
  await expect(host.getByText(/^Starts with /)).toHaveCount(0);
});
