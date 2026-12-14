import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config";

// Testy jednostkowe czystej logiki z src/lib (aliasy generatora MF z vite.config). e2e/ to Playwright.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ["src/**/*.test.ts"],
      environment: "node",
    },
  }),
);
