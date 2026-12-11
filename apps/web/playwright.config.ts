import { defineConfig, devices } from "@playwright/test";

const iphone = process.env.PROFAM_TEST_BROWSER === "webkit";

export default defineConfig({
  testDir: "./e2e",
  use: {
    ...devices[iphone ? "iPhone 13" : "Pixel 7"],
    baseURL: "http://127.0.0.1:4173",
    launchOptions: iphone
      ? undefined
      : { executablePath: process.env.PROFAM_CHROMIUM_PATH },
  },
  webServer: {
    command: "pnpm start",
    url: "http://127.0.0.1:4173",
    env: { HOST: "127.0.0.1", PORT: "4173" },
  },
});
