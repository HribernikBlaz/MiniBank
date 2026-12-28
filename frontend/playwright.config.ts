import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Končnica .e2e.ts, da testov ne pobere Vitest.
  testMatch: '**/*.e2e.ts',
  // Testi si delijo demonstracijske račune, zato tečejo zaporedno.
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:5173',
    locale: 'sl-SI',
    timezoneId: 'Europe/Ljubljana',
    video: 'retain-on-failure',
  },
});
