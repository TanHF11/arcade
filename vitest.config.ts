import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/**/src/**/*.test.ts",
      "apps/web/src/**/*.test.ts",
      "apps/game-*/src/**/*.test.ts",
      "apps/api/src/**/*.test.ts",
    ],
    environment: "node",
  },
});
