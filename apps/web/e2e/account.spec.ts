import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { localMailLink } from "./local-mail";

test.skip(
  !process.env.PROFAM_MAILPIT_URL,
  "Requires the local Supabase mail catcher",
);

const password = "P1lot-account-test!";

async function signUp(page: Page, email: string) {
  await page.goto("/account?mode=signup");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create an account" }).click();
  await expect(page.getByRole("status")).toContainText("verification link");
}

async function signIn(page: Page, email: string, value = password) {
  await page.goto("/account");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function setupHousehold(page: Page, name: string, displayName: string) {
  await expect(
    page.getByRole("heading", { name: "Create your household" }),
  ).toBeVisible();
  await page.getByLabel("Household name").fill(name);
  await page.getByLabel("Your display name").fill(displayName);
  await page.getByRole("button", { name: "Create household" }).click();
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

test("verified account creates one household, recovers access, and is isolated from a second household", async ({
  page,
  browser,
}) => {
  const ownerEmail = `owner-${crypto.randomUUID()}@example.test`;
  const otherEmail = `other-${crypto.randomUUID()}@example.test`;
  const supabaseUrl = process.env.SUPABASE_URL!;
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const ownerApi = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  await signUp(page, ownerEmail);
  const unverifiedResult = await ownerApi.rpc("create_household", {
    household_name: "Hidden",
    owner_name: "Unverified",
  });
  expect(unverifiedResult.error).toBeTruthy();
  const verification = await localMailLink(
    ownerEmail,
    /Confirm (your signup|your email)/i,
  );

  // Keep the signup browser's PKCE verifier until it follows the email link.
  const visitor = await browser.newPage({ baseURL: "http://127.0.0.1:4173" });
  await signIn(visitor, ownerEmail);
  await expect(visitor.getByRole("alert")).toContainText("Verify your email");
  await visitor.close();
  await page.goto(verification);
  await setupHousehold(page, "Pilot household", "Pilot owner");
  const householdPath = new URL(page.url()).pathname;
  await page.goto("/account?mode=reset");
  await page.getByLabel("Password", { exact: true }).fill("Should-Not-Change!");
  await page.getByRole("button", { name: "Set a new password" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Request a fresh password reset link.",
  );
  await page.goto(householdPath);

  const householdId = householdPath.split("/").pop();

  const login = await ownerApi.auth.signInWithPassword({
    email: ownerEmail,
    password,
  });
  expect(login.error).toBeNull();
  const repeated = await ownerApi.rpc("create_household", {
    household_name: "Repeated submit",
    owner_name: "Pilot owner",
  });
  expect(repeated.error).toBeNull();
  expect(repeated.data).toBe(householdId);

  const second = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 393, height: 851 },
  });
  await signUp(second, otherEmail);
  await second.goto(
    await localMailLink(otherEmail, /Confirm (your signup|your email)/i),
  );
  await setupHousehold(second, "Separate household", "Separate adult");
  await second.goto(householdPath);
  await expect(
    second.getByRole("heading", { name: "Household unavailable" }),
  ).toBeVisible();
  const otherApi = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
  expect(
    (await otherApi.auth.signInWithPassword({ email: otherEmail, password }))
      .error,
  ).toBeNull();
  const outside = await otherApi
    .from("households")
    .select("id")
    .eq("id", householdId);
  expect(outside.error).toBeNull();
  expect(outside.data).toEqual([]);
  await second.close();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(householdPath);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.getByLabel("Email", { exact: true }).fill(ownerEmail);
  await page.getByRole("button", { name: "Get a password reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link");
  await page.goto(await localMailLink(ownerEmail, /Reset your password/i));
  await expect(
    page.getByRole("heading", { name: "Set a new password" }),
  ).toBeVisible();
  const replacement = "New-P1lot-account-test!";
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Set a new password" }).click();
  await expect(
    page.getByRole("link", { name: "Pilot household" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, ownerEmail, replacement);
  await expect(
    page.getByRole("link", { name: "Pilot household" }),
  ).toBeVisible();
});
