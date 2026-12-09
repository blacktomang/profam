import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { password, setupHousehold, signUp } from "./account-helpers";
import { jakartaToday, jakartaWeek } from "../src/features/ledger/jakarta-week";
import { localMailLink } from "./local-mail";

const inviteMailbox = process.env.PROFAM_INVITE_MAILPIT_URL;
test.skip(
  !process.env.PROFAM_MAILPIT_URL || !inviteMailbox,
  "Requires local account and invitation mail catchers",
);

async function accept(page: Page, name: string) {
  await page.getByLabel("Your display name").fill(name);
  await page.getByRole("button", { name: "Accept invitation" }).click();
}

test("owner resends, revokes, and removes an invited adult with current access", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  const ownerEmail = `owner-${crypto.randomUUID()}@example.test`;
  const memberEmail = `member-${crypto.randomUUID()}@example.test`;
  const revokeEmail = `revoke-${crypto.randomUUID()}@example.test`;
  const family = "Invitation pilot";
  const notice = /Join a household on Profam/i;
  const confirmation = /Confirm (your signup|your email)/i;

  await signUp(page, ownerEmail);
  await page.goto(await localMailLink(ownerEmail, confirmation));
  await setupHousehold(page, family, "Pilot owner");
  const familyPath = new URL(page.url()).pathname.replace(/\/$/, "");
  const familyId = familyPath.split("/").pop()!;
  await page.getByRole("link", { name: "Family settings" }).click();
  await expect(
    page.getByRole("heading", { name: "Family settings" }),
  ).toBeVisible();

  const send = async (email: string) => {
    await page.getByLabel("Invite an adult by email").fill(email);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByRole("status")).toContainText("Invitation sent.");
    await expect(
      page.getByRole("listitem").filter({ hasText: email }),
    ).toContainText("Pending");
    return localMailLink(email, notice, inviteMailbox);
  };

  const first = await send(memberEmail);
  await page
    .getByRole("listitem")
    .filter({ hasText: memberEmail })
    .getByRole("button", { name: "Resend" })
    .click();
  const replacement = await localMailLink(
    memberEmail,
    notice,
    inviteMailbox,
    first,
  );
  const revoked = await send(revokeEmail);
  await page
    .getByRole("listitem")
    .filter({ hasText: revokeEmail })
    .getByRole("button", { name: "Revoke" })
    .click();
  await expect(
    page.getByRole("listitem").filter({ hasText: revokeEmail }),
  ).toContainText("Revoked");

  await page.goto(replacement);
  await accept(page, "Wrong account");
  await expect(page.getByRole("alert")).toContainText("invited email address");
  await page.getByRole("link", { name: "Use a different account" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("invite")).toBe(
    new URL(replacement).searchParams.get("token"),
  );

  const member = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 393, height: 851 },
  });
  await member.goto(replacement);
  const signupPath = await member
    .getByRole("link", { name: "Create an account" })
    .getAttribute("href");
  await signUp(member, memberEmail, signupPath!);
  await member.goto(await localMailLink(memberEmail, confirmation));
  await expect(
    member.getByRole("heading", { name: "Join a household" }),
  ).toBeVisible();
  await member.goto(first);
  await accept(member, "Pilot member");
  await expect(member.getByRole("alert")).toContainText("fresh link");
  await member.goto(replacement);
  await accept(member, "Pilot member");
  await expect(member.getByText(family, { exact: true })).toBeVisible();

  const api = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  expect(
    (await api.auth.signInWithPassword({ email: memberEmail, password })).error,
  ).toBeNull();
  const digest = (link: string) =>
    createHash("sha256")
      .update(new URL(link).searchParams.get("token")!)
      .digest("hex");
  const repeated = await api.rpc("accept_invitation", {
    digest: digest(replacement),
    member_name: "Pilot member",
  });
  expect(repeated.error).toBeNull();
  expect(repeated.data).toBe(familyId);
  const revokedAdult = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
  });
  await signUp(revokedAdult, revokeEmail);
  await revokedAdult.goto(await localMailLink(revokeEmail, confirmation));
  await revokedAdult.goto(revoked);
  await accept(revokedAdult, "Revoked recipient");
  await expect(revokedAdult.getByRole("alert")).toContainText("fresh link");
  await revokedAdult.close();
  const forbidden = await api.rpc("issue_invitation", {
    target: familyId,
    address: revokeEmail,
    digest: "1".repeat(64),
  });
  expect(forbidden.error?.code).toBe("42501");
  await member.getByRole("link", { name: "Family settings" }).click();
  await expect(member.getByRole("heading", { name: "Adults" })).toBeVisible();
  await expect(
    member.getByRole("heading", { name: "Invitations" }),
  ).toHaveCount(0);

  await page.goto(`${familyPath}/settings`);
  await expect(
    page.getByRole("listitem").filter({ hasText: memberEmail }),
  ).toContainText("Accepted");
  await page
    .getByLabel("Child display name", { exact: true })
    .fill("Child fixture");
  await page
    .getByLabel("Adult for new child")
    .selectOption({ label: "Pilot member" });
  await page.getByRole("button", { name: "Add child" }).click();
  const childRow = page
    .getByRole("listitem")
    .filter({ hasText: "Child fixture" });
  await expect(childRow).toContainText("Assigned to Pilot member");
  await expect(childRow.getByLabel("Edit child display name")).toHaveCount(0);
  await member.reload();
  await member.getByLabel("Edit child display name").fill("Renamed child");
  await member.getByRole("button", { name: "Save child name" }).click();
  await expect(member.getByRole("status")).toContainText(
    "Child profile saved.",
  );
  const child = await api
    .from("child_profiles")
    .select("id")
    .eq("household_id", familyId)
    .single();
  expect(child.error).toBeNull();
  const childTarget = { target: familyId, child: child.data!.id };
  const noAssignmentPermission = await api.rpc("manage_child", {
    ...childTarget,
    operation: "assign",
    child_name: null,
    adult: (await api.auth.getUser()).data.user!.id,
  });
  expect(noAssignmentPermission.error?.code).toBe("42501");

  const outsider = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  expect(
    (await outsider.auth.signInWithPassword({ email: revokeEmail, password }))
      .error,
  ).toBeNull();
  const outsideHousehold = await outsider.rpc("create_household", {
    household_name: "Outside family",
    owner_name: "Outside adult",
  });
  expect(outsideHousehold.error).toBeNull();
  const outsideChildren = await outsider
    .from("child_profiles")
    .select("id")
    .eq("household_id", familyId);
  expect(outsideChildren.data).toEqual([]);
  const outsideRename = await outsider.rpc("manage_child", {
    ...childTarget,
    operation: "rename",
    child_name: "Outside rename",
    adult: null,
  });
  expect(outsideRename.error?.code).toBe("42501");

  await page.reload();
  const renamed = page
    .getByRole("listitem")
    .filter({ hasText: "Renamed child" });
  await renamed
    .getByLabel("Assigned adult")
    .selectOption({ label: "Pilot owner" });
  await renamed.getByRole("button", { name: "Save assignment" }).click();
  await expect(renamed).toContainText("Assigned to Pilot owner");
  const deniedRename = await api.rpc("manage_child", {
    ...childTarget,
    operation: "rename",
    child_name: "Unauthorized name",
    adult: null,
  });
  expect(deniedRename.data).toBe(false);
  await renamed
    .getByLabel("Assigned adult")
    .selectOption({ label: "Pilot member" });
  await renamed.getByRole("button", { name: "Save assignment" }).click();
  await expect(renamed).toContainText("Assigned to Pilot member");
  await page.getByRole("link", { name: "This week" }).click();
  await expect(page.getByLabel("Date", { exact: true })).toHaveValue(
    jakartaToday(),
  );
  await page.getByLabel("Type", { exact: true }).selectOption("income");
  await page.getByLabel("Label", { exact: true }).fill("Pilot income");
  await page.getByLabel("Rupiah amount", { exact: true }).fill("1.5");
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(
    page.getByText("Enter a positive whole-rupiah amount.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Label", { exact: true })).toHaveValue(
    "Pilot income",
  );
  await page.getByLabel("Rupiah amount", { exact: true }).fill("12000");
  let lostResponse = false;
  await page.route("**/_serverFn/**", async (route) => {
    if (!lostResponse && route.request().method() === "POST") {
      lostResponse = true;
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("connectionreset");
      return;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Couldn't confirm the save",
  );
  await page.unroute("**/_serverFn/**");
  await page.reload();
  await expect(page.getByLabel("Label", { exact: true })).toHaveValue(
    "Pilot income",
  );
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("status")).toContainText("already saved");
  await page.getByLabel("Type", { exact: true }).selectOption("expense");
  await page.getByLabel("Label", { exact: true }).fill("Pilot expense");
  await page.getByLabel("Rupiah amount", { exact: true }).fill("2000");
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("status")).toContainText("Transaction added");

  await page.getByRole("link", { name: "Family money" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Pilot income" }),
  ).toHaveCount(1);
  await expect(page.getByText(/Rp\s*10[.,]000/)).toBeVisible();
  const ledgerPath = `${familyPath}/money`;
  await member.goto(ledgerPath);
  await expect(member.getByText(/Rp\s*10[.,]000/)).toBeVisible();
  await expect(
    member.getByRole("button", { name: "Delete transaction" }),
  ).toHaveCount(0);
  const entry = await api
    .from("shared_transactions")
    .select("id")
    .eq("label", "Pilot income")
    .single();
  expect(entry.error).toBeNull();
  const otherHouseholdDelete = await outsider.rpc("delete_transaction", {
    target: familyId,
    entry: entry.data!.id,
  });
  expect(otherHouseholdDelete.error?.code).toBe("42501");
  expect(
    (
      await outsider
        .from("shared_transactions")
        .select("id")
        .eq("household_id", familyId)
    ).data,
  ).toEqual([]);
  const nonCreatorDelete = await api.rpc("delete_transaction", {
    target: familyId,
    entry: entry.data!.id,
  });
  expect(nonCreatorDelete.data).toBe(false);

  const income = page.getByRole("listitem").filter({ hasText: "Pilot income" });
  await income.getByText("Correct transaction", { exact: true }).click();
  await income.getByLabel("Rupiah amount", { exact: true }).fill("15000");
  await income.getByRole("button", { name: "Save correction" }).click();
  await expect(income.getByRole("status")).toContainText(
    "Transaction corrected",
  );
  await member.reload();
  await expect(member.getByText(/Rp\s*13[.,]000/)).toBeVisible();
  await member.getByRole("link", { name: "Previous week" }).click();
  await expect(member.getByText("No transactions in this week.")).toBeVisible();

  const expense = page
    .getByRole("listitem")
    .filter({ hasText: "Pilot expense" });
  page.once("dialog", (dialog) => dialog.dismiss());
  await expense.getByRole("button", { name: "Delete transaction" }).click();
  await expect(expense).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await expense.getByRole("button", { name: "Delete transaction" }).click();
  await expect(expense).toHaveCount(0);
  await page.goto(`${familyPath}/settings`);
  await member.goto(`${familyPath}/settings`);
  await page.getByRole("link", { name: "This week" }).click();
  const ownerGoal = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Pilot owner", exact: true }),
  });
  await ownerGoal.getByText("Set a goal", { exact: true }).click();
  await ownerGoal.getByLabel("Goal title").fill("Plan next week's meals");
  await ownerGoal.getByLabel("Next step (optional)").fill("Check the pantry");
  await ownerGoal.getByLabel("Status").selectOption("in_progress");
  await ownerGoal.getByLabel("What happened").fill("We listed the ingredients");
  await ownerGoal.getByLabel("What we learned").fill("Use what we have first");
  await ownerGoal
    .getByLabel("What got in the way")
    .fill("The list needed quantities");
  await ownerGoal
    .getByLabel("Help needed")
    .fill("Check portions with the family");
  await ownerGoal.getByRole("button", { name: "Save goal" }).click();
  await expect(ownerGoal.getByRole("status")).toContainText("Goal saved");
  await expect(
    ownerGoal
      .getByRole("definition")
      .filter({ hasText: "We listed the ingredients" }),
  ).toBeVisible();

  await member.getByRole("link", { name: "This week" }).click();
  const childGoal = member.getByRole("article").filter({
    has: member.getByRole("heading", { name: "Renamed child", exact: true }),
  });
  await childGoal.getByText("Set a goal", { exact: true }).click();
  await childGoal.getByLabel("Goal title").fill("Choose a book");
  await childGoal.getByRole("button", { name: "Save goal" }).click();
  await expect(childGoal.getByRole("status")).toContainText("Goal saved");
  const source = await api
    .from("weekly_goals")
    .select("id,adult_id")
    .eq("title", "Plan next week's meals")
    .single();
  expect(source.error).toBeNull();
  const deniedGoal = await api.rpc("save_weekly_goal", {
    target: familyId,
    goal_week: jakartaWeek(jakartaToday()).monday,
    adult: source.data!.adult_id,
    child: null,
    goal_title: "Cannot overwrite",
    step: "",
    goal_state: "done",
    what_happened: "",
    what_learned: "",
    what_blocked: "",
    requested_help: "",
  });
  expect(deniedGoal.error?.code).toBe("42501");
  const ownerApi = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  expect(
    (await ownerApi.auth.signInWithPassword({ email: ownerEmail, password }))
      .error,
  ).toBeNull();
  const unassignedChildGoal = await ownerApi.rpc("save_weekly_goal", {
    target: familyId,
    goal_week: jakartaWeek(jakartaToday()).monday,
    adult: null,
    child: child.data!.id,
    goal_title: "Cannot overwrite child's goal",
    step: "",
    goal_state: "done",
    what_happened: "",
    what_learned: "",
    what_blocked: "",
    requested_help: "",
  });
  expect(unassignedChildGoal.error?.code).toBe("42501");
  const crossFamilyGoal = await outsider.rpc("carry_weekly_goal", {
    target: familyId,
    source_goal: source.data!.id,
    revised_step: "Outside attempt",
  });
  expect(crossFamilyGoal.error?.code).toBe("42501");

  await page.reload();
  await expect(page.getByText("Choose a book", { exact: true })).toBeVisible();
  await expect(
    page
      .getByRole("article")
      .filter({
        has: page.getByRole("heading", { name: "Renamed child", exact: true }),
      })
      .getByText("Edit goal", { exact: true }),
  ).toHaveCount(0);
  await ownerGoal.getByText("Set again next week", { exact: true }).click();
  await ownerGoal.getByLabel("Revised next step").fill("Draft a shopping list");
  await ownerGoal
    .getByRole("button", { name: "Set goal for next week" })
    .click();
  await expect(ownerGoal.getByRole("status")).toContainText(
    "Goal set for next week",
  );
  await ownerGoal
    .getByRole("button", { name: "Set goal for next week" })
    .click();
  await expect(ownerGoal.getByRole("alert")).toContainText(
    "already has a goal for next week",
  );
  await page.getByRole("link", { name: "Next week" }).click();
  await expect(
    page.getByText("Next step: Draft a shopping list", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: "We listed the ingredients" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Current week" }).click();
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: "We listed the ingredients" }),
  ).toBeVisible();
  await page.goto(`${familyPath}/settings`);
  await member.goto(`${familyPath}/settings`);
  const departed = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Adults", exact: true }) })
    .getByRole("listitem")
    .filter({ hasText: "Pilot member" });
  expect(await departed.count()).toBe(1);
  page.once("dialog", (dialog) => dialog.accept());
  await departed.getByRole("button", { name: "Remove adult" }).click();
  await expect(departed).toContainText("Departed");
  await departed.getByRole("button", { name: "Hide departed adult" }).click();
  await expect(departed).toContainText("Hidden from new work");
  const removedRename = await api.rpc("manage_child", {
    ...childTarget,
    operation: "rename",
    child_name: "Removed adult name",
    adult: null,
  });
  expect(removedRename.error?.code).toBe("42501");
  await expect(renamed).toContainText("Needs an active adult assignment");
  await member.reload();
  await expect(
    member.getByRole("heading", { name: "Household unavailable" }),
  ).toBeVisible();
  expect(
    (await api.from("households").select("id").eq("id", familyId)).data,
  ).toEqual([]);
  await member.close();
});
