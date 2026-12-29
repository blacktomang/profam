import { expect, test } from "@playwright/test";

test("verification feedback stays separate from the sign-in fields on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/account?link=expired");

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("This email link could not be used.");

  const email = page.getByLabel("Email", { exact: true });
  const password = page.getByLabel("Password", { exact: true });
  const alertBox = (await alert.boundingBox())!;
  const emailBox = (await email.boundingBox())!;
  const passwordBox = (await password.boundingBox())!;
  expect(alertBox.y + alertBox.height).toBeLessThan(emailBox.y);
  expect(emailBox.y + emailBox.height).toBeLessThan(passwordBox.y);
  await expect(page.getByText("Password strength")).toHaveCount(0);

  await page.goto("/account?mode=verify&kind=signup&token=sample");
  await expect(
    page.getByRole("button", { name: "Verify email" }),
  ).toBeVisible();
  await expect(email).toHaveCount(0);
  await expect(password).toHaveCount(0);
});

for (const [mode, title] of [
  ["signup", "Create an account"],
  ["reset", "Set a new password"],
] as const) {
  test(`${mode} shows live password strength and rejects unmet requirements`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/account?mode=${mode}`);

    const password = page.getByLabel("Password", { exact: true });
    const meter = page.getByRole("status");
    const filledBars = page.locator(
      ".account-password-bars [data-filled=true]",
    );
    const requirements = page.getByRole("list", {
      name: "Password requirements",
    });
    await expect(filledBars).toHaveCount(0);
    await expect(requirements.getByRole("listitem")).toHaveCount(5);

    await password.fill("Ab1!");
    await expect(meter).toHaveText("Password strength: Weak");
    await expect(filledBars).toHaveCount(1);

    await password.fill("Pilot123");
    await expect(meter).toHaveText("Password strength: Fair");
    await expect(filledBars).toHaveCount(2);
    await expect(requirements).toContainText("Required: Special character");

    if (mode === "signup")
      await page
        .getByLabel("Email", { exact: true })
        .fill("pilot@example.test");
    await page.getByRole("button", { name: title }).click();
    await expect(password).toHaveAccessibleDescription(
      /Add a special character/,
    );

    await password.fill("Pilot123!");
    await expect(meter).toHaveText("Password strength: Strong");
    await expect(filledBars).toHaveCount(3);
    await expect(requirements).toContainText("Met: Special character");
    await expect(password).toHaveAttribute("aria-invalid", "false");
    expect(
      await page.locator("body").evaluate((body) => body.scrollWidth),
    ).toBeLessThanOrEqual(320);
  });
}
