import { expect, test } from '@playwright/test';
import { ACCOUNTS, EMPTY_STORAGE_STATE } from '../../support/accounts';

test.describe('authentication', () => {
  test.use({ storageState: EMPTY_STORAGE_STATE });

  test('redirects protected routes to the sign-in page', async ({ page }) => {
    await page.goto('/calendar');

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible();
    await expect(page.getByText('Demo access')).toBeVisible();
    await expect(page.getByText('Social desk / workspace access')).toBeVisible();
  });

  test('signs in with a demo account and opens the calendar', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: /Creator\s+maya@theplanner\.dev/i }).click();

    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.getByText('Calendar / month view')).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Switch workspace' })).toBeVisible();
    await expect(page.getByText(ACCOUNTS.maya.email)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  test('opens the tenant People demo as a tenant manager', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: /Tenant manager/i }).click();

    await expect(page).toHaveURL(/\/calendar$/);
    await page.getByRole('link', { name: 'People' }).click();

    await expect(page).toHaveURL(/\/people$/);
    await expect(page.locator('.tenant-panel')).toBeVisible();
    await expect(page.getByRole('button', { name: 'New user' })).toBeVisible();
  });

  test('shows an error for invalid credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('textbox', { name: 'Email' }).fill(ACCOUNTS.maya.email);
    await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password');
    await page.getByRole('button', { name: 'Open the planner' }).click();

    await expect(page.getByRole('alert')).toContainText('Sign in failed');
    await expect(page.getByRole('alert')).toContainText(/email or password is incorrect/i);
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('session', () => {
  test('signs out and guards the calendar', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByText('Calendar / month view')).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible();

    await page.goto('/calendar');
    await expect(page).toHaveURL(/\/login$/);
  });
});
