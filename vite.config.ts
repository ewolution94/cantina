import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
// @ts-expect-error plain ESM module shared with the production server
import { createApi } from './server/kochwerk.mjs';

// Mount the same API the production server uses, so dev and prod behave identically.
function api(): Plugin {
  const handler = createApi({ cacheFile: 'data/menu.json' });
  return {
    name: 'cantina-api',
    configureServer: (server) => void server.middlewares.use(handler),
    configurePreviewServer: (server) => void server.middlewares.use(handler),
  };
}

// public/boot.js runs before the first paint (the theme, the splash). As a file it would put a network round trip in
// front of the first pixel, which an installed app shows as a white screen, so the build writes it into the page
// (Fundus's pattern). The server allows it by its hash (server/server.mjs).
function inlineBoot(): Plugin {
  return {
    name: 'cantina-inline-boot',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const tag = '<script src="/boot.js"></script>';
        if (!html.includes(tag)) throw new Error('index.html no longer loads /boot.js the same way');
        const code = await readFile('public/boot.js', 'utf8');
        if (/<\/script/i.test(code)) throw new Error('boot.js holds a </script and cannot be inlined');
        return html.replace(tag, () => `<script>\n${code.trimEnd()}\n    </script>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [svelte(), api(), inlineBoot()],
  server: { port: 5200, strictPort: true },
  preview: { port: 5201, strictPort: true },
  build: { target: 'es2022' },
});
