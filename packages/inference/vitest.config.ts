import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    // Run tests sequentially to avoid rate limit cache state leaking between tests
    pool: "forks",
    maxWorkers: 1,
    fileParallelism: false,
  },
});
