import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/**/src/**/*.test.ts",
      "apps/web/src/**/*.test.ts",
      "apps/game-demo/src/**/*.test.ts",
      "apps/game-paddle/src/**/*.test.ts",
      "apps/game-snake/src/**/*.test.ts",
      "apps/game-breakout/src/**/*.test.ts",
      "apps/api/src/**/*.test.ts",
    ],
    environment: "node",
  },
});
