import { expect, test } from '@playwright/test';
import { readSeedMeta } from '../../support/accounts';
import { acceptNextDialog, toast, uniqueId } from '../../support/helpers';

test.describe('roles & permissions', () => {
  test('shows the role matrix and the locked super admin role', async ({ page }) => {
    const { tenantName } = readSeedMeta();
    await page.goto('/roles');

    await expect(page.getByRole('heading', { name: 'Roles & permissions', level: 1 })).toBeVisible();
    if (tenantName) {
      await expect(page.getByRole('region', { name: 'Tenants' })).toContainText(tenantName);
    }

    for (const role of ['Manager', 'Super admin', 'Worker']) {
      await expect(
        page
          .locator('.role-card')
          .filter({ has: page.getByRole('heading', { name: role, exact: true }) }),
      ).toBeVisible();
    }

    await expect(page.getByText('Tenant workspace baseline', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Additive tenant baseline/).first()).toBeVisible();

    const superadmin = page
      .locator('.role-card')
      .filter({ has: page.getByRole('heading', { name: 'Super admin', exact: true }) });
    await expect(superadmin.getByText('locked', { exact: true })).toBeVisible();
    await expect(superadmin.getByText(/cannot be edited/)).toBeVisible();
    await expect(superadmin.getByRole('checkbox').first()).toBeDisabled();
  });

  test('creates and deletes a custom tenant role', async ({ page }) => {
    const name = uniqueId('E2E Role');
    const { tenantName } = readSeedMeta();

    await page.goto('/roles');
    await expect(page.getByRole('heading', { name: 'Roles & permissions', level: 1 })).toBeVisible();

    await page.getByRole('button', { name: /new role/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Create tenant role' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: 'Tenant' })).toBeVisible();
    if (tenantName) {
      await expect(dialog.getByRole('combobox', { name: 'Tenant' })).toContainText(tenantName);
    }

    await dialog.getByLabel('Role name').fill(name);
    await dialog.getByLabel('Description (optional)').fill('Temporary role from Playwright.');
    await dialog.getByRole('checkbox').first().check();
    await dialog.getByRole('button', { name: /create role/i }).click();

    await expect(toast(page, `${name} role created.`)).toBeVisible();

    const card = page.locator('.role-card').filter({ hasText: name });
    await expect(card).toBeVisible();
    await expect(card.getByText('custom', { exact: true })).toBeVisible();

    acceptNextDialog(page);
    await card.getByRole('button', { name: /delete role/i }).click();

    await expect(toast(page, `${name} deleted.`)).toBeVisible();
    await expect(card).toHaveCount(0);
  });
});
