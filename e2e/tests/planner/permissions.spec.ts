import { expect, test } from '@playwright/test';
import { ADMIN_URL, STORAGE_STATE, readSeedMeta } from '../../support/accounts';

test.describe('viewer permissions', () => {
  test.use({ storageState: STORAGE_STATE.plannerViewer });

  test('viewer can browse the calendar but cannot manage the workspace', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByText('Calendar / month view')).toBeVisible();
    await expect(page.locator('.sidebar__workspace-meta')).toContainText('Viewers');
    await expect(page.getByRole('link', { name: 'Admin console' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'New post' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Add a post/ })).toHaveCount(0);

    await page
      .getByRole('group', { name: 'Calendar view' })
      .getByRole('button', { name: 'Day', exact: true })
      .click();
    await expect(page.getByText('Calendar / day view')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Add a post/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);

    await page.getByRole('link', { name: 'People' }).click();
    await expect(
      page.getByRole('heading', { name: 'People & permissions', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /New permission group/i })).toHaveCount(0);
    await expect(page.getByText('Your group cannot add or remove members.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(
      page.getByText('Your permission group cannot edit workspace settings.'),
    ).toBeVisible();
    await expect(
      page.getByText('Your permission group cannot link social accounts.'),
    ).toBeVisible();
    await expect(
      page.getByRole('textbox', { name: 'Display name', exact: true }),
    ).not.toBeEditable();
    await expect(page.getByRole('textbox', { name: 'Description' })).not.toBeEditable();
    await expect(page.getByRole('button', { name: 'Save workspace' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Link account' })).toHaveCount(0);
  });

  test('viewer can open the read-only reporting pages', async ({ page }) => {
    await page.goto('/board');
    await expect(page.getByRole('heading', { name: 'Board', level: 1 })).toBeVisible();

    await page.goto('/analytics');
    await expect(page.getByRole('heading', { name: 'Metrics', level: 1 })).toBeVisible();

    await page.goto('/approvals');
    await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
  });
});

test.describe('super admin access', () => {
  test.use({ storageState: STORAGE_STATE.plannerSuperadmin });

  test('super admin sees every workspace in the switcher', async ({ page }) => {
    await page.goto('/calendar');

    await expect(page.getByText('Calendar / month view')).toBeVisible();
    await expect(page.locator('.sidebar__workspace-meta')).toContainText('Super admin');
    await expect(page.locator('.sidebar__workspace-meta')).toContainText('global');

    const workspaceSelect = page.getByRole('combobox', { name: 'Switch workspace' });
    await workspaceSelect.click();
    await expect(page.getByRole('option', { name: 'Northlight Studio' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'Andes Coffee' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('super admin deep-links to a workspace and sees the admin console link', async ({
    page,
  }) => {
    const andesId = readSeedMeta().mayaWorkspaceIds.andes;
    if (!andesId) {
      throw new Error('Andes workspace id is missing from the seed metadata.');
    }

    await page.goto(`/calendar?workspace=${andesId}`);
    await expect(page.getByText('Calendar / month view')).toBeVisible();

    const workspaceSelect = page.getByRole('combobox', { name: 'Switch workspace' });
    await expect(workspaceSelect).toContainText('Andes Coffee');

    const adminLink = page.getByRole('link', { name: 'Admin console' });
    await expect(adminLink).toBeVisible();
    await expect(adminLink).toHaveAttribute('target', '_blank');
    await expect(adminLink).toHaveAttribute('rel', 'noopener');
    const configuredUrl = (
      await page.locator('meta[name="admin-url"]').getAttribute('content')
    )?.replace(/\/+$/, '');
    await expect(adminLink).toHaveAttribute('href', configuredUrl ?? ADMIN_URL);
  });
});
