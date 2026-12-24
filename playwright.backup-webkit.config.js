import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.js';

// Only the backup flow needs this additional WebKit / touch-device pass.
export default defineConfig({ ...base, testMatch:'backup.spec.js',
  projects:[{name:'webkit-iphone',use:{...devices['iPhone 13'],launchOptions:{}}}],
});
