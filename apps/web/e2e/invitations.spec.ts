import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import {
  password,
  verifyAndLogin,
  setupHousehold,
  signUp,
} from "./account-helpers";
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

test("owner reviews money, goals, and meeting recaps with invited adults", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const ownerEmail = `owner-${crypto.randomUUID()}@example.test`;
  const memberEmail = `member-${crypto.randomUUID()}@example.test`;
  const revokeEmail = `revoke-a-long-email-${crypto.randomUUID()}@invitations.example.test`;
  const secondEmail = `second-${crypto.randomUUID()}@example.test`;
  const family = "Invitation pilot";
  const notice = /Join a household on Profam/i;
  const confirmation = /Confirm (your signup|your email)/i;

  await signUp(page, ownerEmail);
  await page.goto(await localMailLink(ownerEmail, confirmation));
  await verifyAndLogin(page, ownerEmail);
  await setupHousehold(page, family, "Pilot owner");
  const familyPath = new URL(page.url()).pathname.replace(/\/$/, "");
  const familyId = familyPath.split("/").pop()!;
  await page.getByRole("link", { name: "Family settings" }).click();
  await expect(
    page.getByRole("heading", { name: "Family settings" }),
  ).toBeVisible();

  const scheduling = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Weekly meeting schedule" }),
  });
  const saveSchedule = () =>
    scheduling.getByRole("button", { name: "Save meeting schedule" }).click();
  await expect(scheduling.getByText("No meeting schedule yet.")).toBeVisible();
  await page.getByRole("link", { name: "Weekly meeting" }).click();
  await expect(
    page.getByText("No meeting schedule yet.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Start weekly meeting" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("week"))
    .toBe(jakartaWeek(jakartaToday()).previous);
  await expect(
    page.getByRole("heading", { name: "Meeting room" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to agenda" }).click();
  await page.getByRole("link", { name: "Family settings" }).click();
  await scheduling.getByLabel("Weekly meeting day").selectOption("1");
  await saveSchedule();
  await expect(
    scheduling.locator("p").getByText("Monday", { exact: true }),
  ).toBeVisible();
  await scheduling.getByLabel("Meeting time in Jakarta").fill("19:00");
  await saveSchedule();
  await expect(
    scheduling.getByText("Monday at 19:00 Jakarta time", { exact: true }),
  ).toBeVisible();
  await scheduling.getByLabel("Weekly meeting day").selectOption("0");
  await saveSchedule();
  await expect(scheduling.getByText("No meeting schedule yet.")).toBeVisible();
  await scheduling.getByLabel("Weekly meeting day").selectOption("1");
  await saveSchedule();
  await expect(
    scheduling.locator("p").getByText("Monday", { exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Weekly meeting" }).click();
  await expect(page.getByText(/Next scheduled meeting: Monday/)).toBeVisible();
  await page.getByRole("link", { name: "Start weekly meeting" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("week"))
    .toBe(jakartaWeek(jakartaToday()).previous);
  await page.getByRole("link", { name: "Back to agenda" }).click();
  await page.getByRole("link", { name: "Family settings" }).click();
  await page.getByLabel("Meeting time in Jakarta").fill("19:00");
  await page.getByRole("button", { name: "Save meeting schedule" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Meeting schedule saved.",
  );
  await page.getByRole("link", { name: "Weekly meeting" }).click();
  await expect(page.getByText(/at 7:00 PM Jakarta time/)).toBeVisible();
  const calendar = await page.request.get(`${familyPath}/meeting/calendar.ics`);
  expect(calendar.headers()["content-type"]).toContain("text/calendar");
  expect(await calendar.text()).toContain("RRULE:FREQ=WEEKLY");
  const anonymousCalendar = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
  });
  const anonymousDownload = await anonymousCalendar.request.get(
    `${familyPath}/meeting/calendar.ics`,
  );
  expect(anonymousDownload.headers()["content-type"] ?? "").not.toContain(
    "text/calendar",
  );
  await anonymousCalendar.close();
  await page.getByRole("link", { name: "Family settings" }).click();

  const send = async (email: string) => {
    await page.getByLabel("Invite an adult by email").fill(email);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Invitation sent." }),
    ).toBeVisible();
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
  await expect(page.getByRole("alert")).toContainText("cooldown");
  const search = new URL("/api/v1/search", inviteMailbox);
  search.searchParams.set("query", "to:" + memberEmail);
  const inbox = await fetch(search).then((response) => response.json());
  expect(
    inbox.messages.filter((mail: { Subject: string }) =>
      notice.test(mail.Subject),
    ),
  ).toHaveLength(1);
  const replacement = first;
  const revoked = await send(revokeEmail);
  const secondInvite = await send(secondEmail);
  const row = page.getByRole("listitem").filter({ hasText: revokeEmail });
  await row.getByRole("button", { name: "Cancel invitation" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(revokeEmail);
  await expect(dialog).toContainText("WIB");
  await expect(
    dialog.getByRole("button", { name: "Keep invitation" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(row).toContainText("Pending");
  await row.getByRole("button", { name: "Cancel invitation" }).click();
  await dialog.getByRole("button", { name: "Cancel invitation" }).click();
  await expect(row).toContainText("Canceled");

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
  await verifyAndLogin(member, memberEmail);
  await expect(
    member.getByRole("heading", { name: "Join a household" }),
  ).toBeVisible();
  await member.goto(replacement);
  await accept(member, "Pilot member");
  await expect(member.getByText(family, { exact: true })).toBeVisible();
  const secondAdult = await browser.newPage({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1440, height: 900 },
  });
  await secondAdult.goto(secondInvite);
  const secondSignup = await secondAdult
    .getByRole("link", { name: "Create an account" })
    .getAttribute("href");
  await signUp(secondAdult, secondEmail, secondSignup!);
  await secondAdult.goto(await localMailLink(secondEmail, confirmation));
  await verifyAndLogin(secondAdult, secondEmail);
  await accept(secondAdult, "Second invited adult");
  await expect(secondAdult.getByText(family, { exact: true })).toBeVisible();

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
  await verifyAndLogin(revokedAdult, revokeEmail);
  await revokedAdult.goto(revoked);
  await accept(revokedAdult, "Revoked recipient");
  await expect(revokedAdult.getByRole("alert")).toContainText("fresh link");
  await revokedAdult.close();
  const scheduleDenied = await api.rpc("set_meeting_schedule", {
    target: familyId,
    meeting_weekday: 3,
    local_meeting_time: "19:00",
  });
  expect(scheduleDenied.error?.code).toBe("42501");
  const privateClaim = await api.rpc("claim_meeting_reminders");
  expect(privateClaim.error?.code).toBe("42501");
  const forbidden = await api.rpc("issue_invitation", {
    target: familyId,
    address: revokeEmail,
    digest: "1".repeat(64),
    replacement: null,
    receipt: crypto.randomUUID(),
  });
  expect(forbidden.error?.code).toBe("42501");
  await member.getByRole("link", { name: "Family settings" }).click();
  await expect(member.getByRole("heading", { name: "Adults" })).toBeVisible();
  await expect(
    member.getByRole("button", { name: "Save meeting schedule" }),
  ).toHaveCount(0);
  await expect(
    member.getByRole("heading", { name: "Invitations" }),
  ).toHaveCount(0);

  await expect(
    member
      .locator("section")
      .filter({
        has: member.getByRole("heading", { name: "Weekly meeting schedule" }),
      })
      .locator("p")
      .getByText("Monday at 19:00 Jakarta time", { exact: true }),
  ).toBeVisible();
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
  const outsideSchedule = await outsider
    .from("households")
    .select("meeting_day,meeting_time")
    .eq("id", familyId);
  expect(outsideSchedule.data).toEqual([]);
  const outsideScheduleWrite = await outsider.rpc("set_meeting_schedule", {
    target: familyId,
    meeting_weekday: 4,
    local_meeting_time: "19:00",
  });
  expect(outsideScheduleWrite.error?.code).toBe("42501");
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
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: "Add transaction" }).click();
  const addTransaction = page.getByRole("region", { name: "Add transaction" });
  await expect(addTransaction.getByLabel("Date", { exact: true })).toHaveValue(
    jakartaToday(),
  );
  await addTransaction
    .getByLabel("Type", { exact: true })
    .selectOption("income");
  await addTransaction
    .getByLabel("Label", { exact: true })
    .fill("Pilot income");
  await addTransaction.getByLabel("Rupiah amount", { exact: true }).fill("1.5");
  await addTransaction.getByRole("button", { name: "Add transaction" }).click();
  await expect(
    page.getByText("Enter a positive whole-rupiah amount.", { exact: true }),
  ).toBeVisible();
  await expect(addTransaction.getByLabel("Label", { exact: true })).toHaveValue(
    "Pilot income",
  );
  await addTransaction
    .getByLabel("Rupiah amount", { exact: true })
    .fill("12000");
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
  await addTransaction.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Couldn't confirm the save",
  );
  await page.unroute("**/_serverFn/**");
  await page.reload();
  await expect(addTransaction.getByLabel("Label", { exact: true })).toHaveValue(
    "Pilot income",
  );
  await addTransaction.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("status")).toContainText("already saved");
  await addTransaction
    .getByLabel("Type", { exact: true })
    .selectOption("expense");
  await addTransaction
    .getByLabel("Label", { exact: true })
    .fill("Pilot expense");
  await addTransaction
    .getByLabel("Rupiah amount", { exact: true })
    .fill("2000");
  await addTransaction.getByRole("button", { name: "Add transaction" }).click();
  await expect(page.getByRole("status")).toContainText("Transaction added");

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
  await member.getByText("Change week", { exact: true }).click();
  await member.getByRole("link", { name: "Previous week" }).click();
  await expect(member.getByText(/No transactions this week/)).toBeVisible();

  const expense = page
    .getByRole("listitem")
    .filter({ hasText: "Pilot expense" });
  const currentLedgerWeek = jakartaWeek(jakartaToday());
  const lastSunday = jakartaWeek(currentLedgerWeek.previous!).sunday;
  await expense.getByText("Correct transaction", { exact: true }).click();
  await expense.getByLabel("Date", { exact: true }).fill(lastSunday);
  await expense.getByRole("button", { name: "Save correction" }).click();
  await expect(expense).toHaveCount(0);
  await page.getByText("Change week", { exact: true }).click();
  await page.getByRole("link", { name: "Previous week" }).click();
  await expect(expense).toBeVisible();
  await member.reload();
  await expect(member.locator(".money-totals")).toContainText("2.000");
  page.once("dialog", (dialog) => dialog.dismiss());
  await expense.getByRole("button", { name: "Delete transaction" }).click();
  await expect(expense).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await expense.getByRole("button", { name: "Delete transaction" }).click();
  await expect(expense).toHaveCount(0);
  await page.goto(`${familyPath}/settings`);
  await member.goto(`${familyPath}/settings`);
  await page.getByRole("link", { name: "Goals", exact: true }).click();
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

  await member.getByRole("link", { name: "Goals", exact: true }).click();
  const childGoal = member.getByRole("article").filter({
    has: member.getByRole("heading", { name: "Renamed child", exact: true }),
  });
  await childGoal.getByText("Set a goal", { exact: true }).click();
  await childGoal.getByLabel("Goal title").fill("Choose a book");
  await childGoal.getByRole("button", { name: "Save goal" }).click();
  await expect(childGoal.getByRole("status")).toContainText("Goal saved");
  await secondAdult.goto(familyPath);
  const readOnlyChildGoal = secondAdult.getByRole("article").filter({
    has: secondAdult.getByRole("heading", {
      name: "Renamed child",
      exact: true,
    }),
  });
  await expect(readOnlyChildGoal).toContainText("Choose a book");
  await expect(
    readOnlyChildGoal.getByText("Edit goal", { exact: true }),
  ).toHaveCount(0);
  await secondAdult.getByRole("link", { name: "Family settings" }).click();
  await expect(
    secondAdult.getByRole("heading", { name: "Adults" }),
  ).toBeVisible();
  await expect(
    secondAdult.getByRole("heading", { name: "Invitations" }),
  ).toHaveCount(0);
  await secondAdult.close();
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
  await expect(
    page.locator("#weekly-goals").getByText("Choose a book", { exact: true }),
  ).toBeVisible();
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
  await page.getByText("Change week", { exact: true }).click();
  await page.getByRole("link", { name: "Next week" }).click();
  await expect(
    page.getByText("Next step: Draft a shopping list", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: "We listed the ingredients" }),
  ).toHaveCount(0);
  await page.getByText("Change week", { exact: true }).click();
  await page.getByRole("link", { name: "Current week" }).click();
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: "We listed the ingredients" }),
  ).toBeVisible();
  await page.goto(`${familyPath}/settings`);
  await member.goto(`${familyPath}/settings`);
  const meetingPath = `${familyPath}/meeting`;
  const roomPath = `${familyPath}/meeting-room`;
  const pastMonday = jakartaWeek(jakartaToday()).previous!;
  const pastPath = `${meetingPath}?week=${pastMonday}`;
  const memberId = (await api.auth.getUser()).data.user!.id;
  const historicalIncome = await ownerApi.rpc("add_transaction", {
    target: familyId,
    submission: crypto.randomUUID(),
    happened_on: pastMonday,
    direction: "income",
    rupiah: 3000,
    summary: "Historical income",
    entry_category: null,
  });
  expect(historicalIncome.data).toBe("created");
  const invalidActionSave = await ownerApi.rpc("save_meeting", {
    target: familyId,
    meeting_week: pastMonday,
    recap_summary: "Should be rolled back",
    discussed_income: "3000",
    discussed_expenses: "0",
    initial_actions: [{ description: "", adult: memberId }],
  });
  expect(invalidActionSave.error?.code).toBe("23514");
  expect(
    (
      await ownerApi
        .from("meeting_recaps")
        .select("week_start")
        .eq("household_id", familyId)
        .eq("week_start", pastMonday)
    ).data,
  ).toEqual([]);

  await page.goto(pastPath);
  await page.getByRole("link", { name: "Start weekly meeting" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/meeting-room\\?week=${pastMonday}$`),
  );
  await expect(page.getByText(/Rp\s*3[.,]000/).first()).toBeVisible();
  await page
    .getByLabel("What did the family agree on?")
    .fill("Earlier weekly recap");
  await page.getByRole("button", { name: "Add a follow-up action" }).click();
  await page.getByLabel("Action description").fill("Check the pantry together");
  await page
    .getByLabel("Assigned adult")
    .selectOption({ label: "Pilot member" });
  await page.getByRole("button", { name: "Save recap" }).click();
  await expect(page.getByRole("status")).toContainText("Meeting recap saved");
  await expect(
    page.getByRole("link", { name: "Return to weekly agenda" }),
  ).toBeVisible();
  await expect(
    page.getByText("Earlier weekly recap", { exact: true }),
  ).toBeVisible();

  const storageState = await page.context().storageState();
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const preview = await browser.newContext({
      storageState,
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    try {
      const home = await preview.newPage();
      await home.goto(new URL(familyPath, page.url()).href);
      await expect(
        home.getByRole("heading", { name: "Choose a book" }),
      ).toBeVisible();
      await expect(
        home.getByText("Use what we have first", { exact: true }).first(),
      ).toBeVisible();
      await expect(
        home.getByRole("link", { name: /Check the pantry together/ }),
      ).toBeVisible();
      await home.screenshot({
        path: testInfo.outputPath(`populated-home-${width}.png`),
        fullPage: true,
      });
    } finally {
      await preview.close();
    }
  }

  await page.getByRole("link", { name: "Back to agenda" }).click();
  await page.getByText("Change week", { exact: true }).click();
  await page.getByRole("link", { name: "Current week" }).click();
  await expect(
    page.getByRole("heading", { name: "Weekly meeting" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open room to write recap" }).click();
  await expect(
    page.getByRole("heading", { name: "Meeting room" }),
  ).toBeVisible();
  for (const prompt of [
    "What came in and went out?",
    "What could we save or earn next week?",
    "What did each person learn or need help with?",
  ])
    await expect(page.getByText(prompt, { exact: true })).toBeVisible();
  await expect(
    page.getByText("We listed the ingredients", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Check the pantry together", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("What did the family agree on?")
    .fill("Keep our weekly food plan");

  const editIncome = (rupiah: number) =>
    ownerApi.rpc("correct_transaction", {
      target: familyId,
      entry: entry.data!.id,
      happened_on: jakartaToday(),
      direction: "income",
      rupiah,
      summary: "Pilot income",
      entry_category: null,
    });
  expect((await editIncome(18000)).data).toBe(true);
  await page.getByRole("button", { name: "Save recap" }).click();
  await expect(page.getByRole("alert")).toContainText("ledger totals changed");
  await expect(page.getByLabel("What did the family agree on?")).toHaveValue(
    "Keep our weekly food plan",
  );
  await expect(page.getByText(/Rp\s*18[.,]000/).first()).toBeVisible();
  await page.getByRole("button", { name: "Save recap" }).click();
  await expect(
    page.getByText("Keep our weekly food plan", { exact: true }),
  ).toBeVisible();

  const retryRecap = await ownerApi.rpc("save_meeting", {
    target: familyId,
    meeting_week: jakartaWeek(jakartaToday()).monday,
    recap_summary: "Repeat",
    discussed_income: "18000",
    discussed_expenses: "0",
    initial_actions: [],
  });
  expect(retryRecap.data).toBe("already_saved");
  expect((await editIncome(19000)).data).toBe(true);
  await member.goto(meetingPath);
  await expect(
    member.getByRole("heading", { name: "Totals discussed" }),
  ).toBeVisible();
  await expect(member.getByText(/Rp\s*18[.,]000/).first()).toBeVisible();
  await expect(member.getByText(/Rp\s*19[.,]000/)).toHaveCount(0);
  const earlier = member
    .getByRole("listitem")
    .filter({ hasText: "Check the pantry together" });
  await earlier.getByRole("button", { name: "Mark done" }).click();
  await expect(member.getByRole("status")).toContainText("Action marked done");
  await expect(earlier).toHaveCount(0);
  await member.goto(pastPath);
  await expect(
    member
      .getByRole("listitem")
      .filter({ hasText: "Check the pantry together" }),
  ).toContainText("Done");
  const conflictWeek = jakartaWeek(pastMonday).previous!;
  await page.goto(`${roomPath}?week=${conflictWeek}`);
  await page
    .getByLabel("What did the family agree on?")
    .fill("Draft from the owner");
  const competingRecap = await api.rpc("save_meeting", {
    target: familyId,
    meeting_week: conflictWeek,
    recap_summary: "Recap saved by the other adult",
    discussed_income: "0",
    discussed_expenses: "0",
    initial_actions: [],
  });
  expect(competingRecap.data).toBe("saved");
  await page.getByRole("button", { name: "Save recap" }).click();
  await expect(page.getByRole("alert")).toContainText("A recap already exists");
  await expect(page.getByLabel("What did the family agree on?")).toHaveValue(
    "Draft from the owner",
  );
  await page.getByRole("button", { name: "Open saved recap" }).click();
  await expect(
    page.getByText("Recap saved by the other adult", { exact: true }),
  ).toBeVisible();

  const pendingMeeting = await page.context().newPage();
  await pendingMeeting.goto(
    `${roomPath}?week=${jakartaWeek(conflictWeek).previous!}`,
  );
  await pendingMeeting
    .getByLabel("What did the family agree on?")
    .fill("Keep this recap draft");
  await pendingMeeting
    .getByRole("button", { name: "Add a follow-up action" })
    .click();
  await pendingMeeting
    .getByLabel("Action description")
    .fill("Keep this follow-up draft");
  await pendingMeeting
    .getByLabel("Assigned adult")
    .selectOption({ label: "Pilot member" });
  const outsideRecaps = await outsider
    .from("meeting_recaps")
    .select("week_start")
    .eq("household_id", familyId);
  expect(outsideRecaps.data).toEqual([]);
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
  await pendingMeeting.getByRole("button", { name: "Save recap" }).click();
  await expect(pendingMeeting.getByRole("alert")).toContainText(
    "assignee is no longer active",
  );
  await expect(pendingMeeting.getByLabel("Assigned adult")).toHaveValue("");
  await expect(
    pendingMeeting.getByLabel("What did the family agree on?"),
  ).toHaveValue("Keep this recap draft");
  await expect(pendingMeeting.getByLabel("Action description")).toHaveValue(
    "Keep this follow-up draft",
  );
  await pendingMeeting
    .getByLabel("Assigned adult")
    .selectOption({ label: "Pilot owner" });
  await pendingMeeting.getByRole("button", { name: "Save recap" }).click();
  await expect(
    pendingMeeting.getByText("Keep this recap draft", { exact: true }),
  ).toBeVisible();
  await pendingMeeting.close();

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
