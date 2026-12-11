import { defineConfig, devices } from "@playwright/test";

// Testy na lokalnym środowisku CodeLiteHouse (k3s, *.localhost): prawdziwe KSeFast, Zitadel,
// contact-service i contact-admin. Uruchamiane ręcznie (`npm run test:e2e:local`), nie w CI.
// Środowisko ma działać i mieć wdrożony bieżący kod: infrastructure/local/local.ps1 up -Only ksefast
export default defineConfig({
  testDir: "./e2e-local",
  outputDir: "./test-results/local",
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://ksefast.localhost",
    locale: "pl-PL",
    timezoneId: "Europe/Warsaw",
    // Bez śladów (trace): zapisałyby hasło i token administratora.
  },
});
