import { expect, test } from '@playwright/test';
import { ACCOUNTS, EMPTY_STORAGE_STATE, readSeedMeta } from '../../support/accounts';

test.describe('admin authentication', () => {
  test.use({ storageState: EMPTY_STORAGE_STATE });

  test('redirects unauthenticated visitors to the console login', async ({ page }) => {
    await page.goto('/overview');

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in to the console' })).toBeVisible();
    await expect(page.getByText('THE PLANNER // ADMIN CONSOLE')).toBeVisible();
  });

  test('signs in as the super admin', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('textbox', { name: 'Email' }).fill(ACCOUNTS.superadmin.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(ACCOUNTS.superadmin.password);
    await page.getByRole('button', { name: /enter console/i }).click();

    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible();
    await expect(page.getByText('superadmin', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('unrestricted access')).toBeVisible();
  });

  test('shows an error for invalid credentials', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('textbox', { name: 'Email' }).fill(ACCOUNTS.superadmin.email);
    await page.getByRole('textbox', { name: 'Password' }).fill('wrong-password');
    await page.getByRole('button', { name: /enter console/i }).click();

    await expect(page.getByRole('alert')).toContainText(/email or password is incorrect/i);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('blocks workspace accounts without console access', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('textbox', { name: 'Email' }).fill(ACCOUNTS.creator.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(ACCOUNTS.creator.password);
    await page.getByRole('button', { name: /enter console/i }).click();

    await expect(page.getByRole('alert')).toContainText(/does not have admin console access/i);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('allows a tenant manager into the scoped console', async ({ page }) => {
    const manager = readSeedMeta().manager;
    await page.goto('/login');

    await page.getByRole('textbox', { name: 'Email' }).fill(manager.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(manager.password);
    await page.getByRole('button', { name: /enter console/i }).click();

    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.getByText('manager', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('tenant scoped access')).toBeVisible();
  });
});

test.describe('admin session', () => {
  test('signs out and guards the console', async ({ page }) => {
    await page.goto('/users');
    await expect(page.getByRole('heading', { name: 'Users', level: 1 })).toBeVisible();

    await page.getByRole('button', { name: /sign out/i }).click();

    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/overview');
    await expect(page).toHaveURL(/\/login$/);
  });
});
