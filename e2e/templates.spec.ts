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

test("an ideas page opens its template as a new show", async ({ visit }) => {
  const host = await visit({ phone: true });
  await host.goto("/");
  await host.getByRole("link", { name: "Award ideas" }).click();
  await host.getByRole("link", { name: /Office award ideas/ }).click();
  await expect(
    host.getByRole("heading", { name: "Office award ideas", level: 1 }),
  ).toBeVisible();
  // Each category with what it's for
  await expect(
    host.getByRole("heading", { name: "Unsung Hero", level: 2 }),
  ).toBeVisible();

  await host.getByRole("link", { name: "Create this show" }).click();
  await expect(
    host.getByRole("radio", { name: "Office party", exact: true }),
  ).toBeChecked();
});
