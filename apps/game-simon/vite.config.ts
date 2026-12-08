import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.VITE_GAME_BASE ?? "/",
  server: {
    port: 5181,
  },
});
