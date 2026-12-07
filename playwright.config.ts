import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e", testMatch: "**/*.e2e.ts", timeout: 90_000,
  expect: { timeout: 20_000 },
  use: { baseURL: "http://localhost:3101", browserName: "chromium", channel: process.platform === "win32" ? "chrome" : undefined, trace: "retain-on-failure" },
  webServer: { command: "node node_modules/next/dist/bin/next dev -p 3101", url: "http://localhost:3101", reuseExistingServer: false, timeout: 120_000 },
});
