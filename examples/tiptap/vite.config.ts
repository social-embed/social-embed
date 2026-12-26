import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.EMBED_BASE ?? "./",
});
