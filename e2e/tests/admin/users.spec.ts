import { expect, test } from '@playwright/test';
import { toast, uniqueId } from '../../support/helpers';

test.describe('user registry', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/users');
    await expect(page.getByRole('heading', { name: 'Users', level: 1 })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
  });

  test('searches users and clears the search', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search users' });

    await search.fill('maya@theplanner.dev');
    await page.getByRole('button', { name: /find/i }).click();

    await expect(page.getByRole('cell', { name: /maya@theplanner\.dev/ })).toBeVisible();
    await expect(page.locator('.toolbar__meta')).toContainText('1 records');

    await page.getByRole('button', { name: /clear/i }).click();

    await expect(search).toHaveValue('');
    await expect(page.getByRole('cell', { name: /admin@theplanner\.dev/ })).toBeVisible();
  });

  test('opens an existing user in the edit dialog', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search users' }).fill('noah@theplanner.dev');
    await page.getByRole('button', { name: /find/i }).click();

    const row = page.locator('.tui-table tbody tr').filter({ hasText: 'noah@theplanner.dev' });
    await row.getByRole('button', { name: /edit/i }).click();

    const dialog = page.getByRole('dialog', { name: /Edit user/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Email')).toHaveValue('noah@theplanner.dev');
    await expect(dialog.getByLabel('Email')).not.toBeEditable();
    await expect(
      dialog.getByText('Email is the account key and cannot be changed.'),
    ).toBeVisible();
    await expect(dialog.getByLabel('Display name')).not.toHaveValue('');

    await dialog.getByRole('button', { name: '[ cancel ]' }).click();
    await expect(dialog).toBeHidden();
  });

  test('creates a worker and deactivates the account', async ({ page }) => {
    const suffix = uniqueId('e2e').replace(/\s+/g, '.');
    const email = `${suffix}@theplanner.dev`;
    const displayName = suffix;

    await page.getByRole('button', { name: /new user/i }).click();

    const createDialog = page.getByRole('dialog', { name: 'Create user' });
    await expect(createDialog).toBeVisible();

    await createDialog.getByLabel('Email').fill(email);
    await createDialog.getByLabel('Display name').fill(displayName);
    await createDialog.getByLabel('Password').fill('Playwright123!');
    await createDialog.getByRole('checkbox', { name: /Northlight Studio/ }).check();

    const groupSelect = createDialog.getByRole('combobox', {
      name: /Permission group .* Northlight Studio/,
    });
    await expect(groupSelect).toBeVisible();
    await groupSelect.click();
    await page.getByRole('option', { name: /Creators/ }).click();
    await expect(groupSelect).toContainText('Creators');

    await createDialog.getByRole('button', { name: /create user/i }).click();

    await expect(toast(page, `${displayName} created.`)).toBeVisible();

    const memberships = await page.evaluate(async (search) => {
      const token = localStorage.getItem('the-planner-admin.token');
      const response = await fetch(`/api/admin/users?search=${encodeURIComponent(search)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error(`admin users request failed: ${response.status}`);
      }
      const users = (await response.json()) as Array<{
        email: string;
        workspaceMemberships?: Array<{
          workspaceId: string;
          groupId: string;
          groupName: string | null;
        }>;
      }>;
      return users.find((user) => user.email === search)?.workspaceMemberships ?? [];
    }, email);
    expect(memberships).toContainEqual(
      expect.objectContaining({ groupName: 'Creators' }),
    );

    const search = page.getByRole('searchbox', { name: 'Search users' });
    await search.fill(email);
    await page.getByRole('button', { name: /find/i }).click();

    const row = page.locator('.tui-table tbody tr').filter({ hasText: email });
    await expect(row).toBeVisible();
    await expect(row.getByText('Worker', { exact: true })).toBeVisible();

    await row.getByRole('button', { name: /edit/i }).click();

    const editDialog = page.getByRole('dialog', { name: /Edit user/ });
    await expect(editDialog).toBeVisible();
    await expect(
      editDialog.getByRole('combobox', {
        name: /Permission group .* Northlight Studio/,
      }),
    ).toContainText('Creators');
    await editDialog.getByRole('checkbox', { name: 'Account active' }).uncheck();
    await editDialog.getByRole('button', { name: '[ save changes ]' }).click();

    await expect(toast(page, `${displayName} updated.`)).toBeVisible();
    await expect(row.getByText('disabled', { exact: true })).toBeVisible();
  });
});
