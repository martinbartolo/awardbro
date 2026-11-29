import { testDb } from "../src/test/integration/db";
import { createShow, expect, test } from "./show";

test.afterAll(async () => {
  await testDb.$disconnect();
});

test("the manage page asks anyone but the host for the password", async ({
  visit,
}) => {
  const host = await visit();
  const code = await createShow(host, {
    name: "Office Awards",
    password: "stapler",
  });

  const guest = await visit();
  await guest.goto(`/manage/${code}`);
  // The password page names the show, and shows nothing of it
  const password = guest.getByLabel("Enter the show's password to set it up");
  await expect(password).toBeVisible();
  await expect(
    guest.getByRole("heading", { name: "Office Awards", level: 1 }),
  ).toBeVisible();
  await expect(guest.getByRole("button", { name: "Add category" })).toHaveCount(
    0,
  );

  const submit = guest.getByRole("button", { name: "Open the show" });
  await password.fill("wrong");
  await submit.click();
  // Next to the field, which keeps what was typed to correct it
  await expect(
    guest.getByRole("alert").filter({ hasText: "Wrong password. Try again." }),
  ).toBeVisible();
  await expect(password).toHaveValue("wrong");
  await expect(password).toHaveAttribute("aria-invalid", "true");

  await password.fill("stapler");
  await submit.click();
  await expect(
    guest.getByRole("heading", { name: "Office Awards", level: 1 }),
  ).toBeVisible();
  await expect(
    guest.getByRole("button", { name: "Add category" }),
  ).toBeVisible();
});

test("a show without a password opens straight to the manage page", async ({
  visit,
}) => {
  const host = await visit();
  const code = await createShow(host, {
    name: "Old Awards",
    password: "temporary",
  });
  // Only shows from before passwords were required have none
  await testDb.session.update({ where: { code }, data: { password: null } });

  const guest = await visit();
  await guest.goto(`/manage/${code}`);
  await expect(
    guest.getByRole("heading", { name: "Old Awards", level: 1 }),
  ).toBeVisible();
  await expect(
    guest.getByLabel("Enter the show's password to set it up"),
  ).toHaveCount(0);
});
