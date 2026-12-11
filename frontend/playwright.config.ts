import { defineConfig, devices } from "@playwright/test";

import { API_PORT, STUB_PORT, WEB_PORT } from "./e2e/ports";

// Testujemy zbudowaną aplikację (razem ze statycznym HTML poradników). Nic nie wychodzi na zewnątrz:
// pobieranie faktur ma zaślepione całe /api, a formularz kontaktowy idzie przez prawdziwe proxy
// do zaślepki contact-service (server/e2e/contactBackend.ts).
export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: "pl-PL",
    timezoneId: "Europe/Warsaw",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx e2e/contactBackend.ts",
      cwd: "../server",
      env: { E2E_API_PORT: String(API_PORT), E2E_STUB_PORT: String(STUB_PORT) },
      port: API_PORT,
      reuseExistingServer: false,
    },
    {
      command: `npm run build && npm run preview -- --port ${WEB_PORT} --strictPort`,
      env: { KSEFAST_API_URL: `http://127.0.0.1:${API_PORT}` },
      port: WEB_PORT,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
