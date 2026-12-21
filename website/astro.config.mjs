import { defineConfig } from 'astro/config';
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'http://localhost:8080',
  build: { format: 'file', inlineStylesheets: 'never' }, // separate files, so the server can refuse inline scripts
  vite: { build: { assetsInlineLimit: 0 } },
});
