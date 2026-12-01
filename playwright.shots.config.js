import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

export default defineConfig({
  ...base,
  testDir: './scripts/shots',
  outputDir: './test-results/overview-shot-run',
  reporter: 'list',
  webServer: { ...base.webServer[0], reuseExistingServer: false },
});
