import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    testTimeout: 10000,
    hookTimeout: 15000,
    globalSetup: ["./src/test-global-setup.ts"],
    pool: "threads",
    maxWorkers: 4,
    isolate: true,
  },
});
