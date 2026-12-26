import { defineConfig } from "astro/config";

export default defineConfig({
  base: process.env.EMBED_BASE || "/",
  output: "static",
});
