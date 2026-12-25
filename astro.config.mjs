// @ts-check
import { defineConfig } from "astro/config";
import tailwind from "@astrojs/tailwind";
import astroIcon from 'astro-icon';
import mdx from '@astrojs/mdx';
import react from "@astrojs/react";
import playformCompress from "@playform/compress";
import vercel from "@astrojs/vercel/serverless";

// https://astro.build/config
export default defineConfig({
  integrations: [
    tailwind(),
    mdx(),
    react(),
    astroIcon({
      include: {
        mdi: ["*"],
        ri: ['*'],
        'simple-icons': ['*'],
      },
    }),
    playformCompress({
      CSS: false,
      Image: false,
      HTML: {
        "html-minifier-terser": {
          // The first one keeps the empty comments that React puts between two texts. Without
          // them it draws the whole component again. The rest are the defaults, which this replaces.
          ignoreCustomComments: [/^\s*$/, /^\s*[#[\]!/]/, /\$/, /^\s*astro:/],
        },
      },
      Action: {
        Passed: async () => true,  
      },
    })
  ],
  markdown: {
    // The colours are in globals.css, so code follows the theme of the site
    shikiConfig: { theme: 'css-variables' },
  },
  output: 'server',
  adapter: vercel(),
  
});
