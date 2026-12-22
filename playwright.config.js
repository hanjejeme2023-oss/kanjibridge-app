import { defineConfig, devices } from '@playwright/test';
import { BASELINE_PORT, PREVIEW_PORT, PARITY_PORT } from './tests/browser/lib/ports.js';

// CI uses 4173 and 4174. KB_PREVIEW_PORT / KB_BASELINE_PORT move them (a second session on the same PC).
const previewCommand = PREVIEW_PORT === 4173 ? 'npm run preview' : `npx vite preview --host 127.0.0.1 --port ${PREVIEW_PORT} --strictPort`;

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // A slow PC needs more time (on battery one parity test took 5.9 min, docs/STAGE3_GATE.md A); CI keeps the 3 minutes.
  timeout: process.env.CI ? 180_000 : 600_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    launchOptions: { args: ['--disable-gpu', '--disable-gpu-rasterization', '--disable-font-subpixel-positioning'] },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npm run build:sync-test && npx vite preview --outDir test-results/sync-dist --host 127.0.0.1 --port ${Number(process.env.KB_SYNC_TEST_PORT || 4412)} --strictPort`,
      url: `http://127.0.0.1:${Number(process.env.KB_SYNC_TEST_PORT || 4412)}/app/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: previewCommand,
      url: `http://127.0.0.1:${PREVIEW_PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `node tests/browser/lib/serve-baseline.mjs --port ${BASELINE_PORT}`,
      url: `http://127.0.0.1:${BASELINE_PORT}/index.html`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    // Preserve the existing server order used by derived screenshot configurations.
    {
      command: `npm run build:parity-test && npx vite preview --outDir test-results/parity-dist --host 127.0.0.1 --port ${PARITY_PORT} --strictPort`,
      url: `http://127.0.0.1:${PARITY_PORT}/app/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
