import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.VITE_GAME_BASE ?? "/",
  server: {
    host: true,
    port: 5175,
  },
});
