import { expect, test } from '@playwright/test';
import { acceptNextDialog, toast } from '../../support/helpers';

test.describe('workspace settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  });

  test('shows the workspace profile and the linked channels', async ({ page }) => {
    await expect(
      page.getByRole('textbox', { name: 'Display name', exact: true }),
    ).toHaveValue('Northlight Studio');
    await expect(page.getByRole('heading', { name: 'Social accounts' })).toBeVisible();
    await expect(page.getByText('@northlight.studio').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save workspace' })).toBeVisible();
  });

  test('links and disconnects a social account', async ({ page }) => {
    const handle = `e2e-${Date.now().toString(36)}`;

    await page.getByRole('textbox', { name: 'Handle' }).fill(handle);
    await page
      .getByRole('textbox', { name: 'Display name (optional)', exact: true })
      .fill('E2E Test Account');
    await page.getByRole('button', { name: 'Link account' }).click();

    await expect(toast(page, 'Social account linked.')).toBeVisible();

    const row = page.locator('.account-row').filter({ hasText: `@${handle}` });
    await expect(row).toBeVisible();

    acceptNextDialog(page);
    await row.getByRole('button', { name: 'Disconnect' }).click();

    await expect(toast(page, `@${handle} disconnected.`)).toBeVisible();
    await expect(row).toHaveCount(0);
  });
});
