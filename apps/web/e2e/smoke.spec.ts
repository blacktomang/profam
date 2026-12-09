import { expect, test } from "@playwright/test";

test("opens Profam in a narrow mobile browser", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
});
