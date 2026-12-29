import { expect, test } from '@playwright/test';
import { ACCOUNTS, API_URL, STORAGE_STATE, readSeedMeta } from '../../support/accounts';
import { acceptNextDialog, toast, uniqueId } from '../../support/helpers';

test.describe('people & permissions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/people');
    await expect(
      page.getByRole('heading', { name: 'People & permissions', level: 1 }),
    ).toBeVisible();
  });

  test.describe('tenant directory', () => {
    test('lists tenant users and the default permission groups', async ({ page }) => {
      const seed = readSeedMeta();
      const panel = page.locator('.tenant-panel');

      await expect(panel).toBeVisible();
      await expect(page.locator('.member-row')).toHaveCount(0);
      await expect(page.locator('.managers-panel')).toHaveCount(0);

      if (seed.tenantName) {
        await expect(
          panel.getByRole('heading', { name: seed.tenantName, level: 2 }),
        ).toBeVisible();
      }

      for (const person of ['Maya Quispe', 'Leo Mamani', 'Sofia Rojas', 'Noah Vargas']) {
        await expect(page.locator('.tenant-row').filter({ hasText: person })).toBeVisible();
      }
      await expect(
        page.locator('.tenant-row').filter({ hasText: seed.manager.email }),
      ).toBeVisible();

      for (const group of ['Managers', 'Creators', 'Approvers', 'Viewers']) {
        await expect(page.locator('.group-card').filter({ hasText: group })).toBeVisible();
      }

      await expect(page.getByRole('button', { name: /New permission group/i })).toBeVisible();
    });

    test('creates and deletes a custom permission group', async ({ page }) => {
      const name = uniqueId('E2E Group');

      await page.getByRole('button', { name: /New permission group/i }).click();

      const dialog = page.getByRole('dialog', { name: 'New permission group' });
      await expect(dialog).toBeVisible();

      await dialog.getByRole('textbox', { name: /Group name/ }).fill(name);
      await dialog
        .getByRole('textbox', { name: /Description/ })
        .fill('Temporary group created by the Playwright suite.');
      await dialog.getByText('Approve / request changes', { exact: true }).click();
      await dialog.getByRole('button', { name: 'Create group' }).click();

      await expect(toast(page, 'Permission group created.')).toBeVisible();

      const card = page.locator('.group-card').filter({ hasText: name });
      await expect(card).toBeVisible();

      acceptNextDialog(page);
      await card.getByRole('button', { name: /Delete/ }).click();

      await expect(toast(page, 'Permission group deleted.')).toBeVisible();
      await expect(card).toHaveCount(0);
    });
  });

  test.describe('workspace access', () => {
    // Viewers keep the workspace roster fallback: managers, members, effective access.
    test.use({ storageState: STORAGE_STATE.plannerViewer });

    test('shows workspace managers and where their access comes from', async ({ page }) => {
      const seed = readSeedMeta();
      const section = page.locator('.managers-panel');

      await expect(
        section.getByRole('heading', { name: 'Workspace managers', level: 2 }),
      ).toBeVisible();

      const owner = section.locator('.manager-row').filter({ hasText: 'Maya Quispe' });
      await expect(owner).toBeVisible();
      await expect(owner.getByText('owner', { exact: true })).toBeVisible();

      if (seed.variant === 'current') {
        const manager = section.locator('.manager-row').filter({ hasText: seed.manager.email });
        await expect(manager).toBeVisible();
        await expect(manager.getByText('assigned', { exact: true })).toBeVisible();
        await expect(manager.getByText('tenant manager', { exact: true })).toBeVisible();
      }
    });

    test('shows effective access and the permission sources for a member', async ({ page }) => {
      const noah = page.locator('.member-row').filter({ hasText: 'Noah Vargas' });

      await expect(noah.getByText('2 effective', { exact: true })).toBeVisible();
      await expect(noah.getByText(/via role/)).toHaveCount(0);

      await noah.getByRole('button', { name: 'Access for Noah Vargas' }).click();

      const dialog = page.getByRole('dialog', { name: 'Access for Noah Vargas' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText('Platform role', { exact: true })).toBeVisible();
      await expect(dialog.getByText('Worker', { exact: true })).toBeVisible();
      await expect(dialog.getByText('Workspace group', { exact: true })).toBeVisible();
      await expect(dialog.getByText('Viewers', { exact: true })).toBeVisible();
      await expect(dialog.getByRole('heading', { name: 'Group permissions (2)' })).toBeVisible();
      await expect(dialog.getByRole('heading', { name: 'Effective access (2)' })).toBeVisible();
      await expect(dialog.getByText('View posts', { exact: true }).first()).toBeVisible();
      await expect(dialog.getByText('View analytics', { exact: true }).first()).toBeVisible();

      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(dialog).toBeHidden();
    });

    test('reports tenant-role additions separately from the workspace group', async ({
      page,
      request,
    }) => {
      const suffix = uniqueId('E2E Access').replace(/\s+/g, '.');
      const email = `${suffix.toLowerCase()}@theplanner.dev`;
      const displayName = `Access ${suffix}`;
      let roleId: string | undefined;
      let userId: string | undefined;
      let headers: { Authorization: string } | undefined;
      let workerRoleId: string | undefined;

      try {
        const login = await request.post(`${API_URL}/auth/login`, {
          data: ACCOUNTS.superadmin,
        });
        expect(login.ok()).toBeTruthy();
        const { accessToken } = (await login.json()) as { accessToken: string };
        headers = { Authorization: `Bearer ${accessToken}` };

        const [tenantsResponse, workspacesResponse, rolesResponse] = await Promise.all([
          request.get(`${API_URL}/admin/tenants`, { headers }),
          request.get(`${API_URL}/admin/workspaces`, { headers }),
          request.get(`${API_URL}/admin/roles`, { headers }),
        ]);
        const tenants = (await tenantsResponse.json()) as Array<{ id: string }>;
        const workspaces = (await workspacesResponse.json()) as Array<{
          id: string;
          name: string;
          tenantId: string | null;
          groups: Array<{ id: string; name: string }>;
        }>;
        const roles = (await rolesResponse.json()) as Array<{
          id: string;
          key: string;
          tenantId: string | null;
        }>;
        const tenant = tenants[0];
        const workspace =
          workspaces.find((candidate) => candidate.name === 'Northlight Studio') ?? workspaces[0];
        const viewers =
          workspace?.groups.find((group) => group.name === 'Viewers') ?? workspace?.groups[0];
        const workerRole = roles.find((role) => role.key === 'worker' && role.tenantId === null);
        test.skip(!tenant || !workspace || !viewers || !workerRole, 'Seeded access data unavailable');
        test.skip(
          !workspace!.tenantId || workspace!.tenantId !== tenant!.id,
          'This seed keeps Northlight tenant-less, so tenant-role baselines intentionally do not apply.',
        );
        workerRoleId = workerRole!.id;

        const roleResponse = await request.post(`${API_URL}/admin/roles`, {
          headers,
          data: {
            tenantId: tenant!.id,
            name: `E2E Workspace Baseline ${suffix}`,
            description: 'Temporary role created by the Playwright suite.',
            permissions: [],
            workspacePermissions: ['members:manage'],
          },
        });
        expect(roleResponse.ok()).toBeTruthy();
        const role = (await roleResponse.json()) as { id: string };
        roleId = role.id;

        const userResponse = await request.post(`${API_URL}/admin/users`, {
          headers,
          data: {
            email,
            displayName,
            password: 'Playwright123!',
            roleId: role.id,
            workspaceAssignments: [{ workspaceId: workspace!.id, groupId: viewers!.id }],
          },
        });
        expect(userResponse.ok()).toBeTruthy();
        const user = (await userResponse.json()) as { id: string };
        userId = user.id;

        await page.goto('/people');
        await expect(
          page.getByRole('heading', { name: 'People & permissions', level: 1 }),
        ).toBeVisible();

        const row = page.locator('.member-row').filter({ hasText: email });
        await expect(row.getByText('3 effective', { exact: true })).toBeVisible();
        await expect(row.getByText('+1 via role', { exact: true })).toBeVisible();

        await row.getByRole('button', { name: `Access for ${displayName}` }).click();
        const dialog = page.getByRole('dialog', { name: `Access for ${displayName}` });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('heading', { name: 'Group permissions (2)' })).toBeVisible();
        await expect(
          dialog.getByRole('heading', { name: 'Role baseline additions (1)' }),
        ).toBeVisible();
        await expect(dialog.getByRole('heading', { name: 'Effective access (3)' })).toBeVisible();
        await expect(dialog.getByText('Manage members', { exact: true }).first()).toBeVisible();
      } finally {
        if (userId && headers && workerRoleId) {
          await request
            .patch(`${API_URL}/admin/users/${userId}`, {
              headers,
              data: {
                roleId: workerRoleId,
                workspaceAssignments: [],
                active: false,
              },
            })
            .catch(() => undefined);
        }
        if (roleId && headers) {
          await request
            .delete(`${API_URL}/admin/roles/${roleId}`, { headers })
            .catch(() => undefined);
        }
      }
    });
  });
});
