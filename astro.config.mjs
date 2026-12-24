// @ts-check
import { defineConfig } from "astro/config";
import tailwind from "@astrojs/tailwind";
import astroIcon from 'astro-icon';
import mdx from '@astrojs/mdx';
import react from "@astrojs/react";
import playformCompress from "@playform/compress";
import vercel from "@astrojs/vercel/serverless";
import { readFileSync } from "node:fs";

// In MDX, a code block that starts with ```tsx file=src/some/file.tsx shows that file
const codeFromFile = () => (/** @type {any} */ tree) => {
  for (const node of tree.children) {
    const file = node.type === "code" && node.meta?.match(/^file=(\S+)/)?.[1];
    if (file) node.value = readFileSync(file, "utf8").trim();
  }
};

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
      Action: {
        Passed: async () => true,  
      },
    })
  ],
  markdown: {
    remarkPlugins: [codeFromFile],
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    },
  },
  output: 'server',
  adapter: vercel(),
  
});
