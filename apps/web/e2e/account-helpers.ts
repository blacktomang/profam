import { expect, type Page } from "@playwright/test";

export const password = "P1lot-account-test!";

export async function signUp(
  page: Page,
  email: string,
  path = "/account?mode=signup",
) {
  await page.goto(path);
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create an account" }),
  ).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "verification link" }),
  ).toBeVisible();
}

export async function signIn(page: Page, email: string, value = password) {
  await page.goto("/account");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function setupHousehold(
  page: Page,
  name: string,
  displayName: string,
) {
  await expect(
    page.getByRole("heading", { name: "Create your household" }),
  ).toBeVisible();
  await page.getByLabel("Household name").fill(name);
  await page.getByLabel("Your display name").fill(displayName);
  await page.getByRole("button", { name: "Create household" }).click();
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

export async function verifyAndLogin(page: Page, email: string) {
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(
    page.getByRole("heading", { name: "Email verified" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to login" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname !== "/account");
}
