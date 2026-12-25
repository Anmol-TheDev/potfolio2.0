// @ts-check
import { defineConfig } from "astro/config";
import vercel from "@astrojs/vercel";
import base from "./astro.config.mjs";

// Vercel builds with this file. It takes everything from the main config, so the two
// can't drift apart, and only changes the output to a static site.
// https://astro.build/config
export default defineConfig({
  ...base,
  outDir: 'dist',
  output: 'static',
  adapter: vercel(),
});
