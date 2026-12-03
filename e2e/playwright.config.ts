import { defineConfig } from '@playwright/test';
import { ADMIN_URL, PLANNER_URL, STORAGE_STATE } from './support/accounts';

/**
 * The Docker stack is expected to be running:
 *   docker compose up -d
 *
 * Planner       http://localhost:4200
 * Admin console http://localhost:4201
 * API           http://localhost:3000/api
 */
export default defineConfig({
  testDir: './tests',
  globalSetup: './support/global-setup.ts',

  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,

  timeout: 45_000,
  expect: { timeout: 7_500 },

  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'planner',
      testDir: './tests/planner',
      use: {
        baseURL: PLANNER_URL,
        storageState: STORAGE_STATE.plannerManager,
      },
    },
    {
      name: 'admin',
      testDir: './tests/admin',
      use: {
        baseURL: ADMIN_URL,
        storageState: STORAGE_STATE.adminSuperadmin,
      },
    },
  ],
});
