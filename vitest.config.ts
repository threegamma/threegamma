import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Global test patterns for workspace root
    include: ["scripts/**/*.test.ts", "*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**", "**/tmp/**"],
    // Use projects to handle monorepo structure
    projects: [
      // Individual package workspaces
      "packages/*/vitest.config.ts",
    ],
    pool: "threads",
    maxWorkers: 4,
    isolate: true,
  },
});
