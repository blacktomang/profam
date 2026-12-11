import { expect, test } from "@playwright/test";
import {
  formatWeek,
  jakartaToday,
  jakartaWeek,
} from "../src/features/ledger/jakarta-week";
import { verifyAndLogin, setupHousehold, signUp } from "./account-helpers";
import { localMailLink } from "./local-mail";

test.skip(
  !process.env.PROFAM_MAILPIT_URL,
  "Requires local account confirmation",
);

test("home keeps its canvas, navigation, and agenda usable at phone and desktop widths", async ({
  page,
  browserName,
}, testInfo) => {
  test.setTimeout(60_000);
  const email = `weekly-home-${crypto.randomUUID()}@example.test`;
  const household =
    "A household whose name is long enough to truncate on a narrow phone";
  await signUp(page, email);
  await page.goto(
    await localMailLink(email, /Confirm (your signup|your email)/i),
  );
  await verifyAndLogin(page, email);
  await setupHousehold(page, household, "Rani");
  const home = new URL(page.url()).pathname;
  const canvas = page.locator("html");
  const nav = page.getByRole("navigation", { name: "Household", exact: true });
  const money = page.getByRole("heading", { name: "Family money" });
  const meeting = page.getByRole("heading", { name: "Family meeting" });
  const signOut = page.getByRole("button", { name: "Sign out" });

  await expect(page.getByText("What would you like to work on?")).toBeVisible();
  await expect(page.getByText(/Choose a time together/)).toBeVisible();
  await page.getByRole("link", { name: "Add transaction" }).click();
  const form = page.getByRole("region", { name: "Add transaction" });
  await form.getByLabel("Label", { exact: true }).fill("Dummy large expense");
  await form.getByLabel("Rupiah amount").fill("9007199254740991");
  await expect(nav).toBeHidden();
  await form.getByRole("button", { name: "Add transaction" }).click();
  await expect(form.getByRole("status")).toContainText("Transaction added");
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(
    money.locator("..").locator("..").locator(".money-totals"),
  ).toContainText("9.007.199.254.740.991");

  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(canvas).toHaveCSS("background-color", "rgb(255, 254, 252)");
    await expect(page.getByRole("img", { name: "Profam" })).toBeVisible();
    await expect(signOut).toBeInViewport();
    await expect(page.getByText(household, { exact: true })).toHaveAttribute(
      "title",
      household,
    );
    await expect(nav.getByRole("link")).toHaveCount(3);
    const moneyRect = (await money.boundingBox())!;
    const meetingRect = (await meeting.boundingBox())!;
    if (width < 400) {
      expect(meetingRect.y).toBeGreaterThan(moneyRect.y);
      await expect(nav).toHaveCSS("position", "fixed");
    } else {
      expect(meetingRect.x).toBeGreaterThan(moneyRect.x);
      await expect(nav).toHaveCSS("position", "static");
    }
    for (const link of await nav.getByRole("link").all()) {
      const rect = (await link.boundingBox())!;
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
    }
    expect(await canvas.evaluate((el) => el.scrollWidth)).toBe(width);
    await page.screenshot({
      path: testInfo.outputPath(`home-${width}.png`),
      fullPage: true,
    });
  }

  await page.goto(home);
  const homeLink = nav.getByRole("link", { name: "Home" });
  const goalsLink = nav.getByRole("link", { name: "Goals" });
  if (browserName === "chromium") {
    await page.keyboard.press("Tab");
    await expect(homeLink).toBeFocused();
    await expect(homeLink).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link", { name: "Money" })).toBeFocused();
    await page.keyboard.press("Tab");
  } else {
    await page.keyboard.press("Tab");
    await goalsLink.focus();
  }
  await expect(goalsLink).toBeFocused();
  await expect(goalsLink).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#weekly-goals$/);
  await expect(nav.getByRole("link", { name: "Goals" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await page.setViewportSize({ width: 720, height: 450 });
  expect(await canvas.evaluate((el) => el.scrollWidth)).toBe(720);
  await expect(
    page.getByText("9.007.199.254.740.991", { exact: false }).first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Change week", { exact: true }).click();
  await page.getByRole("link", { name: "Previous week" }).click();
  await expect(
    page.getByRole("heading", { name: "Weekly overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open meeting agenda" }).click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("week"))
    .toBe(jakartaWeek(jakartaToday()).previous);
  await expect(page.getByLabel("What did the family agree on?")).toHaveCount(0);
  await page.getByRole("link", { name: "Start weekly meeting" }).click();
  await expect(
    page.getByRole("heading", { name: "Meeting room" }),
  ).toBeInViewport();
  await expect(page).toHaveURL(/\/meeting-room\?week=/);
  const reviewWeek = jakartaWeek(jakartaWeek(jakartaToday()).previous!);
  await expect(
    page.getByText(formatWeek(reviewWeek), { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".meeting-room-hero .goal-cow")).toBeVisible();
  await expect(nav).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Meeting room sections" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("meeting-room-390.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page.getByRole("heading", { name: "Meeting room" }),
  ).toBeInViewport();
  expect(await canvas.evaluate((el) => el.scrollWidth)).toBe(1440);
  await page.screenshot({
    path: testInfo.outputPath("meeting-room-1440.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const recap = page.getByLabel("What did the family agree on?");
  await recap.tap();
  await expect(recap).toBeFocused();
  await page.getByRole("link", { name: "Back to agenda" }).click();
  await expect(
    page.getByRole("heading", { name: "Weekly meeting" }),
  ).toBeVisible();
  await page.goto(home);
  await signOut.click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
