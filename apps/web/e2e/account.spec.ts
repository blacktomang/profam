import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import {
  password,
  verifyAndLogin,
  setupHousehold,
  signIn,
  signUp,
} from "./account-helpers";
import { localMailLink } from "./local-mail";

test.skip(
  !process.env.PROFAM_MAILPIT_URL,
  "Requires the local Supabase mail catcher",
);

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
  await verifyAndLogin(page, ownerEmail);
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
  await verifyAndLogin(second, otherEmail);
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
  await page.bringToFront();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(householdPath);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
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
    page.getByRole("heading", { name: "Password updated" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to login" }).click();
  await signIn(page, ownerEmail, replacement);
  await expect(page).toHaveURL(new URL(householdPath, page.url()).href);
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(new URL(householdPath, page.url()).href);
});

test("email previews preserve another signed-in household until explicit completion", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const owner = `existing-${crypto.randomUUID()}@example.test`;
  const recipient = `verify-${crypto.randomUUID()}@example.test`;
  const confirmation = /Confirm (your signup|your email)/i;
  await signUp(page, owner);
  await page.goto(await localMailLink(owner, confirmation));
  await verifyAndLogin(page, owner);
  await setupHousehold(page, "Existing household", "Owner");
  const family = page.url();
  const probe = await context.newPage();
  async function expectExisting() {
    await probe.goto(family);
    await expect(
      probe.getByText("Existing household", { exact: true }),
    ).toBeVisible();
  }
  await signUp(page, recipient);
  const link = await localMailLink(recipient, confirmation);
  await page.goto(link);
  await expectExisting();
  if (process.env.PROFAM_TEST_DIRECT_AUTH_EMAIL) {
    expect(new URL(link).pathname).toBe("/auth/callback");
    await page.goto(link);
    const api = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    expect(
      (await api.auth.signInWithPassword({ email: recipient, password })).error
        ?.code,
    ).toBe("email_not_confirmed");
  }
  const form = page.url();
  await page.goto("/account?mode=verify&kind=signup&token=invalid");
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "fresh verification link",
  );
  await expectExisting();
  await page.goto(form);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(
    page.getByRole("heading", { name: "Email verified" }),
  ).toBeVisible();
  await probe.goto(family);
  await expect(probe.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, owner);
  await page.waitForURL((url) => url.pathname !== "/account");
  await page.goto("/account?mode=forgot");
  await page.getByLabel("Email", { exact: true }).fill(recipient);
  await page.getByRole("button", { name: "Get a password reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link");
  await page.goto(await localMailLink(recipient, /Reset your password/i));
  await expectExisting();
  await page
    .getByLabel("Password", { exact: true })
    .fill("New-recovery-password-22!");
  await page.getByRole("button", { name: "Set a new password" }).click();
  await expect(
    page.getByRole("heading", { name: "Password updated" }),
  ).toBeVisible();
  await probe.goto(family);
  await expect(probe.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, owner);
  await page.waitForURL((url) => url.pathname !== "/account");
  await page.goto("/account?mode=forgot");
  await page.getByLabel("Email", { exact: true }).fill(owner);
  await page.getByRole("button", { name: "Get a password reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link");
  await page.goto(await localMailLink(owner, /Reset your password/i));
  await expectExisting();
  await page
    .getByLabel("Password", { exact: true })
    .fill("Owner-recovery-password-22!");
  await page.getByRole("button", { name: "Set a new password" }).click();
  await expect(
    page.getByRole("heading", { name: "Password updated" }),
  ).toBeVisible();
  await probe.goto(family);
  await expect(probe.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
