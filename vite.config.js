import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { i18nHtml } from './vite/i18n-html.js';

export const SITE_ORIGIN = 'https://kanjibridge-app.pages.dev';

// D119: the parity build compares the study screens with app v2, so it goes without the new styles. The file is a normal
// stylesheet everywhere else: the app must never wait for it, or fail to start without it.
const parityStyles = () => { let skip = false; return { name: 'parity-styles', enforce: 'pre',
  configResolved(config) { skip = config.mode === 'parity-test'; },
  load(id) { return skip && id.endsWith('/app-ui.css') ? '' : null; } }; };

export default defineConfig({
  appType: 'mpa',
  base: '/',
  plugins: [i18nHtml({ siteOrigin: SITE_ORIGIN }), parityStyles()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    cssMinify: false,
    rollupOptions: {
      input: {
        overview: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
    },
  },
});
