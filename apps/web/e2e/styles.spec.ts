import { expect, test } from "@playwright/test";
import { verifyAndLogin, setupHousehold, signUp } from "./account-helpers";
import { localMailLink } from "./local-mail";

const featureStyles = /\/(?:meeting|money-totals|goal-record)-[^/]+\.css$/;
const meetingStyles = /\/meeting-[^/]+\.css$/;

test.skip(
  !process.env.PROFAM_MAILPIT_URL,
  "Requires local account confirmation",
);

test("feature styles accompany server HTML and load before client navigation paints", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = `styles-${crypto.randomUUID()}@example.test`;
  await signUp(page, email);
  await page.goto(
    await localMailLink(email, /Confirm (your signup|your email)/i),
  );
  await verifyAndLogin(page, email);
  await setupHousehold(page, "CSS pilot", "CSS owner");
  const family = new URL(page.url()).pathname.replace(/\/$/, "");
  await page.goto(`${family}/meeting`);
  const recapLink = page.getByRole("link", {
    name: "Open room to write recap",
  });
  const recapHref = await recapLink.getAttribute("href");
  expect(recapHref).toContain("/meeting-room?");
  await page.goto(recapHref!);
  const recap = "First line\nSecond line";
  await page.getByLabel("What did the family agree on?").fill(recap);
  await page.getByRole("button", { name: "Save recap" }).click();
  await expect(page.locator(".recap-summary")).toBeVisible();

  const storageState = await page.context().storageState();
  const serverRendered = await browser.newContext({
    baseURL,
    storageState,
    javaScriptEnabled: false,
  });
  try {
    const direct = await serverRendered.newPage();
    const response = await direct.goto(`${family}/meeting`);
    expect(response?.ok()).toBe(true);
    const markup = await response!.text();
    const head = markup.slice(0, markup.indexOf("</head>"));
    expect(head).toMatch(/<link[^>]*rel="stylesheet"[^>]*meeting-[^"]+\.css/);
    await expect(direct.locator(".recap-summary")).toHaveCSS(
      "white-space",
      "pre-wrap",
    );
    await expect(direct.locator(".money-totals")).toHaveCSS("display", "grid");
  } finally {
    await serverRendered.close();
  }

  const client = await browser.newContext({ baseURL, storageState });
  try {
    const navigating = await client.newPage();
    const featureRequests: string[] = [];
    navigating.on("request", (request) => {
      if (featureStyles.test(request.url()))
        featureRequests.push(request.url());
    });
    await navigating.goto(`${family}/settings`);
    await expect(
      navigating.getByRole("heading", { name: "Family settings" }),
    ).toBeVisible();
    await expect(
      navigating.getByRole("button", { name: "Send invitation" }),
    ).toBeEnabled();
    expect(featureRequests).toEqual([]);

    let releaseStylesheet = () => {};
    const blocked = new Promise<void>((resolve) => {
      releaseStylesheet = resolve;
    });
    await navigating.route(meetingStyles, async (route) => {
      await blocked;
      await route.continue();
    });
    try {
      await navigating.getByRole("link", { name: "Weekly meeting" }).click();
      await expect
        .poll(() => featureRequests.some((url) => meetingStyles.test(url)))
        .toBe(true);
      await expect(
        navigating.getByRole("heading", { name: "Family settings" }),
      ).toBeVisible();
      await expect(navigating.locator(".recap-summary")).toHaveCount(0);
    } finally {
      releaseStylesheet();
    }
    await expect(navigating.locator(".recap-summary")).toHaveCSS(
      "white-space",
      "pre-wrap",
    );
    await navigating.getByRole("link", { name: "Family settings" }).click();
    await expect(
      navigating.getByRole("heading", { name: "Family settings" }),
    ).toBeVisible();
    await navigating.getByRole("link", { name: "Weekly meeting" }).click();
    await expect(navigating.locator(".recap-summary")).toHaveCSS(
      "white-space",
      "pre-wrap",
    );
    expect(
      featureRequests.filter((url) => meetingStyles.test(url)),
    ).toHaveLength(1);
  } finally {
    await client.close();
  }
});
