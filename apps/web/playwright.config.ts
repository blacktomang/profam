import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    ...devices["Pixel 7"],
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: process.env.PROFAM_CHROMIUM_PATH },
  },
  webServer: {
    command: "pnpm start",
    url: "http://127.0.0.1:4173",
    env: { HOST: "127.0.0.1", PORT: "4173" },
  },
});
