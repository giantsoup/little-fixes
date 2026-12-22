import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 6500 },
  use: {
    actionTimeout: 5500,
    baseURL: process.env.LF_URL || "http://localhost:4197/little-fixes/",
    viewport: { width: 1376, height: 960 },
    screenshot: "only-on-failure",
    hasTouch: true,
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        // Headless Chromium draws WebGL on the CPU by default. Detailed is made for a GPU.
        launchOptions: {
          args:
            process.platform === "darwin"
              ? ["--use-angle=metal", "--enable-gpu"]
              : [],
        },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: process.env.LF_URL
    ? undefined
    : {
        command: "npm run preview -- --port 4197 --strictPort",
        url: "http://localhost:4197/little-fixes/",
        reuseExistingServer: true,
      },
});
