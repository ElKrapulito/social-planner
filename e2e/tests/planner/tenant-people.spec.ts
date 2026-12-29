import { expect, test, type APIRequestContext } from '@playwright/test';
import { ACCOUNTS, API_URL, readSeedMeta } from '../../support/accounts';
import { choosePlannerOption, toast, uniqueId } from '../../support/helpers';

interface AdminUserRow {
  id: string;
  email: string;
}

/**
 * The platform has no delete-user endpoint, so the suite leaves created users
 * deactivated. Resolve the id by email through the admin directory search and
 * patch it with the super admin token.
 */
async function deactivateCreatedUser(request: APIRequestContext, email: string): Promise<void> {
  const login = await request.post(`${API_URL}/auth/login`, {
    data: ACCOUNTS.superadmin,
  });
  if (!login.ok()) {
    return;
  }
  const { accessToken } = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };

  const response = await request.get(
    `${API_URL}/admin/users?search=${encodeURIComponent(email)}`,
    { headers },
  );
  if (!response.ok()) {
    return;
  }

  const users = (await response.json()) as AdminUserRow[];
  const created = users.find((user) => user.email === email);
  if (!created) {
    return;
  }

  await request.patch(`${API_URL}/admin/users/${created.id}`, {
    headers,
    data: { active: false },
  });
}

test.describe('tenant people management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/people');
    await expect(
      page.getByRole('heading', { name: 'People & permissions', level: 1 }),
    ).toBeVisible();
    await expect(page.locator('.tenant-panel')).toBeVisible();
  });

  test('shows the tenant directory, searches it and offers user creation', async ({ page }) => {
    const seed = readSeedMeta();
    test.skip(!seed.tenantName, 'Seed metadata has no tenant name.');

    const panel = page.locator('.tenant-panel');
    await expect(
      panel.getByRole('heading', { name: seed.tenantName!, level: 2 }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'New user', exact: true })).toBeVisible();

    const managerRow = page.locator('.tenant-row').filter({ hasText: seed.manager.email });
    await expect(managerRow).toBeVisible();
    await expect(
      page.locator('.tenant-row').filter({ hasText: 'Sofia Rojas' }),
    ).toBeVisible();

    const search = page.getByRole('searchbox', { name: 'Search people' });
    await search.fill(seed.manager.email);
    await expect(managerRow).toBeVisible();

    await search.fill(uniqueId('nobody matches this'));
    await expect(page.getByText('No users match this search.')).toBeVisible();

    await search.fill('');
    await expect(managerRow).toBeVisible();
  });

  test('creates a user, assigns workspace access, edits and deactivates the account', async ({
    page,
    request,
  }) => {
    const seed = readSeedMeta();
    test.skip(
      !seed.mayaWorkspaceIds.northlight,
      'Seed metadata is missing the Northlight workspace.',
    );

    const suffix = uniqueId('E2E Tenant').replace(/\s+/g, '.');
    const email = `${suffix.toLowerCase()}@theplanner.dev`;
    const displayName = `Tenant ${suffix}`;
    const updatedName = `${displayName} Updated`;
    const password = 'Playwright123!';

    try {
      await page.getByRole('button', { name: 'New user', exact: true }).click();

      const createDialog = page.getByRole('dialog', { name: 'New user' });
      await expect(createDialog).toBeVisible();

      await createDialog.getByLabel('Email').fill(email);
      await createDialog.getByLabel('Display name').fill(displayName);
      await createDialog.getByLabel('Temporary password').fill(password);
      await expect(createDialog.getByRole('combobox', { name: 'Role' })).toContainText('Worker');

      await createDialog.getByRole('button', { name: 'Create user' }).click();
      await expect(toast(page, `${displayName} was created.`)).toBeVisible();

      const row = page.locator('.tenant-row').filter({ hasText: email });
      await expect(row).toBeVisible();
      await expect(row.getByText(displayName, { exact: false })).toBeVisible();
      await expect(row.getByText('No workspaces', { exact: true })).toBeVisible();

      await row.getByRole('button', { name: `Workspace access for ${displayName}` }).click();
      const workspaceDialog = page.getByRole('dialog', {
        name: `Workspace access for ${displayName}`,
      });
      await expect(workspaceDialog).toBeVisible();

      const northlight = workspaceDialog.getByRole('checkbox', { name: /Northlight Studio/ });
      await expect(northlight).toBeVisible();
      await expect(northlight).not.toBeChecked();
      await northlight.check();

      const groupSelect = workspaceDialog.getByRole('combobox', {
        name: 'Permission group for Northlight Studio',
      });
      await expect(groupSelect).toBeVisible();
      await choosePlannerOption(page, groupSelect, 'Creators');
      await expect(groupSelect).toContainText('Creators');

      await workspaceDialog.getByRole('button', { name: 'Save access' }).click();
      await expect(toast(page, 'Workspace access updated.')).toBeVisible();

      const assignedRow = page.locator('.tenant-row').filter({ hasText: email });
      await expect(assignedRow).toContainText('Northlight Studio');
      await expect(assignedRow).toContainText('Creators');

      const login = await request.post(`${API_URL}/auth/login`, {
        data: { email, password },
      });
      expect(login.ok()).toBeTruthy();
      const { accessToken } = (await login.json()) as { accessToken: string };

      const me = await request.get(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      expect(me.ok()).toBeTruthy();
      const meBody = (await me.json()) as {
        user: { email: string; displayName: string };
      };
      expect(meBody.user.email).toBe(email);
      expect(meBody.user.displayName).toBe(displayName);

      await row.getByRole('button', { name: `Edit ${displayName}` }).click();

      const editDialog = page.getByRole('dialog', { name: 'Edit user' });
      await expect(editDialog).toBeVisible();
      await expect(editDialog.getByText(email, { exact: true })).toBeVisible();

      const nameInput = editDialog.getByLabel('Display name');
      await expect(nameInput).toHaveValue(displayName);
      await nameInput.fill(updatedName);
      await editDialog.getByRole('checkbox', { name: 'Account active' }).uncheck();
      await editDialog.getByRole('button', { name: 'Save changes' }).click();

      await expect(toast(page, `${displayName} was updated.`)).toBeVisible();

      const updatedRow = page.locator('.tenant-row').filter({ hasText: email });
      await expect(updatedRow.getByText(updatedName, { exact: false })).toBeVisible();
      await expect(updatedRow.getByText('Disabled', { exact: true })).toBeVisible();
      await expect(updatedRow.getByText('Active', { exact: true })).toHaveCount(0);
    } finally {
      await deactivateCreatedUser(request, email).catch(() => undefined);
    }
  });
});
